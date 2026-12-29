import Tesseract from 'tesseract.js'
import { Jimp } from 'jimp'
import { parse as parseMrz, type FieldName, type ParseResult } from 'mrz'

export type PassportScanFieldName =
  | 'name'
  | 'passport_number'
  | 'gender'
  | 'date_of_birth'
  | 'nationality'
  | 'passport_issue_date'
  | 'passport_expiry_date'

export interface PassportScanField {
  value: string | null
  verified: boolean
  reason?: string
}

export type PassportScanResult = Record<PassportScanFieldName, PassportScanField>

const MRZ_CHARACTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<'
const TD3_LINE_LENGTH = 44
const NAME_TRUNCATION_LENGTH = 39

const ISO3_TO_COUNTRY: Record<string, string> = {
  ETH: 'Ethiopia',
  IND: 'India',
  PHL: 'Philippines',
  IDN: 'Indonesia',
  VNM: 'Vietnam',
  THA: 'Thailand',
  MYS: 'Malaysia',
  SGP: 'Singapore',
  LKA: 'Sri Lanka',
  BGD: 'Bangladesh',
  MMR: 'Myanmar',
}

const SEX_TO_GENDER: Record<string, string> = {
  male: 'Male',
  female: 'Female',
  unspecified: 'Other',
}

let workerPromise: Promise<Tesseract.Worker> | null = null
let workerQueue: Promise<unknown> = Promise.resolve()

function getWorker(): Promise<Tesseract.Worker> {
  if (!workerPromise) {
    workerPromise = Tesseract.createWorker('eng').catch((error) => {
      workerPromise = null
      throw error
    })
  }
  return workerPromise
}

function runOnWorker<T>(task: (worker: Tesseract.Worker) => Promise<T>): Promise<T> {
  const run = workerQueue.then(async () => task(await getWorker()))
  workerQueue = run.catch(() => undefined)
  return run
}

const OCR_TIME_BUDGET_MS = 25_000
const ROTATIONS = [0, 90, 270, 180]
// The MRZ sits at the bottom of the data page. The full frame covers photos with wide margins.
const REGIONS = [
  { top: 0.6, height: 0.4 },
  { top: 0.4, height: 0.45 },
  { top: 0, height: 1 },
]
const OCR_WIDTHS = [1600, 2200]

const DIGIT_LOOKALIKES: Record<string, string> = { O: '0', Q: '0', D: '0', I: '1', L: '1', Z: '2', S: '5', G: '6', B: '8' }
const LETTER_LOOKALIKES: Record<string, string> = { '0': 'O', '1': 'I', '2': 'Z', '5': 'S', '6': 'G', '8': 'B' }

const toDigits = (value: string) => value.replace(/[A-Z]/g, (c) => DIGIT_LOOKALIKES[c] ?? c)
const toLetters = (value: string) => value.replace(/[0-9]/g, (c) => LETTER_LOOKALIKES[c] ?? c)

function checkDigit(value: string): string {
  const weights = [7, 3, 1]
  let sum = 0
  for (let i = 0; i < value.length; i++) {
    const c = value[i]
    const n = c === '<' ? 0 : /[0-9]/.test(c) ? Number(c) : c.charCodeAt(0) - 55
    sum += n * weights[i % 3]
  }
  return String(sum % 10)
}

// OCR confuses O/0, I/1 and so on. Try those swaps until the check digit agrees.
function repairDocumentNumber(raw: string, check: string): string {
  if (checkDigit(raw) === check) return raw
  const variants = [
    raw.slice(0, 2) + toDigits(raw.slice(2)),
    toLetters(raw.slice(0, 2)) + toDigits(raw.slice(2)),
    toLetters(raw.slice(0, 1)) + toDigits(raw.slice(1)),
    toDigits(raw),
  ]
  return variants.find((variant) => checkDigit(variant) === check) ?? raw
}

// Second MRZ line: number(9) check nationality(3) birth(6) check sex expiry(6) check optional(15) check
const SECOND_LINE =
  /([A-Z0-9<]{9})([0-9OQDILZSGB])([A-Z0158<]{3})([0-9OQDILZSGB]{7})([MFX<])([0-9OQDILZSGB]{7})([A-Z0-9<]*)/

function parseSecondLine(line: string): string | null {
  const match = line.match(SECOND_LINE)
  if (!match) return null
  const [, rawNumber, rawNumberCheck, rawNationality, rawBirth, sex, rawExpiry, tail] = match

  const numberCheck = toDigits(rawNumberCheck)
  const number = repairDocumentNumber(rawNumber, numberCheck)
  const birth = toDigits(rawBirth)
  const expiry = toDigits(rawExpiry)
  const optional = tail.slice(0, 16).padEnd(16, '<')

  return `${number}${numberCheck}${toLetters(rawNationality)}${birth}${sex}${expiry}${optional}`.slice(0, TD3_LINE_LENGTH)
}

// First MRZ line: P, type, issuer(3), SURNAME<<GIVEN<NAMES, then "<" fillers.
// OCR often reads the fillers as K, L, C, E or S, so everything after the names is discarded.
function parseFirstLine(line: string): { mrzLine: string; standard: boolean } | null {
  const match = line.match(/P[A-Z<][A-Z<]{3}([A-Z<]+)/)
  if (!match || !match[1].includes('<<')) return null

  const cleanParts = (value: string) =>
    value
      .replace(/[KLCES]{3,}.*$/, '')
      .split('<')
      .filter((part, index) => part.length > 1 && (index === 0 || !/^[KLCES]+$/.test(part)))

  const [beforeSeparator, afterSeparator = ''] = match[1].split('<<')
  let surname = beforeSeparator
  let given = cleanParts(afterSeparator).join('<')

  const standard = Boolean(given)

  // Some passports, or a misread "<", leave a single "<" between surname and given names.
  if (!given) {
    const [first = '', ...others] = cleanParts(beforeSeparator)
    surname = first
    given = others.join('<')
  }
  if (!surname.replace(/</g, '') || !given) return null

  const mrzLine = `${line.slice(match.index!, match.index! + 5)}${surname}<<${given}`
    .padEnd(TD3_LINE_LENGTH, '<')
    .slice(0, TD3_LINE_LENGTH)
  return { mrzLine, standard }
}

function normalizeOcrLines(text: string): string[] {
  return text
    .replace(/[«‹]/g, '<<')
    .split(/\r?\n/)
    .map((line) => line.toUpperCase().replace(/[^A-Z0-9<]/g, ''))
    .filter((line) => line.length >= 10)
}

function countValidCheckDigits(line: string): number {
  return [
    [line.slice(0, 9), line[9]],
    [line.slice(13, 19), line[19]],
    [line.slice(21, 27), line[27]],
  ].filter(([value, check]) => checkDigit(value) === check).length
}

interface MrzReading {
  first: string | null
  fallbackFirst: string | null
  fallbackConfirmed: boolean
  second: string | null
  score: number
  rotation: number | null
}

function collectLines(text: string, reading: MrzReading): void {
  for (const line of normalizeOcrLines(text)) {
    const first = parseFirstLine(line)
    if (first) {
      if (first.standard) {
        reading.first ??= first.mrzLine
      } else if (reading.fallbackFirst === first.mrzLine) {
        reading.fallbackConfirmed = true
      } else {
        reading.fallbackFirst ??= first.mrzLine
      }
      continue
    }
    const second = parseSecondLine(line)
    if (second) {
      const score = countValidCheckDigits(second)
      if (score > reading.score) {
        reading.second = second
        reading.score = score
      }
    }
  }
}

const isComplete = (reading: MrzReading) =>
  (reading.first !== null || reading.fallbackConfirmed) && reading.score === 3

async function loadImage(image: Buffer) {
  const source = await Jimp.read(image)
  const scale = Math.min(1, 2400 / Math.max(source.bitmap.width, source.bitmap.height))
  if (scale < 1) source.scale(scale)
  source.greyscale()
  return source
}

type ScanImage = Awaited<ReturnType<typeof loadImage>>

async function recognizeMrzLines(source: ScanImage): Promise<MrzReading> {
  return runOnWorker(async (worker) => {
    let passes = 0
    const reading: MrzReading = {
      first: null,
      fallbackFirst: null,
      fallbackConfirmed: false,
      second: null,
      score: 0,
      rotation: null,
    }
    const deadline = Date.now() + OCR_TIME_BUDGET_MS

    await worker.setParameters({
      tessedit_pageseg_mode: Tesseract.PSM.SINGLE_BLOCK,
      tessedit_char_whitelist: MRZ_CHARACTERS,
    })

    for (const rotation of ROTATIONS) {
      const rotated = rotation ? source.clone().rotate(rotation) : source
      const { width, height } = rotated.bitmap

      for (const ocrWidth of OCR_WIDTHS) {
        for (const region of REGIONS) {
          const crop = rotated
            .clone()
            .crop({ x: 0, y: Math.floor(height * region.top), w: width, h: Math.floor(height * region.height) })
          crop.resize({ w: ocrWidth }).normalize()

          const result = await worker.recognize(await crop.getBuffer('image/png'))
          collectLines(result.data.text, reading)
          if (reading.second && reading.rotation === null) reading.rotation = rotation
          passes += 1
          // All numbers verified and a name found: further passes only cost time.
          const goodEnough = reading.score === 3 && reading.fallbackFirst !== null && passes >= 2
          if (isComplete(reading) || goodEnough || Date.now() > deadline) return reading
        }
        // Nothing MRZ-like at this angle, so try the next rotation.
        if (!reading.second) break
      }
      if (reading.second) break
    }
    return reading
  })
}

function parseTd3(lines: [string, string]): ParseResult | null {
  try {
    const result = parseMrz(lines, { autocorrect: false })
    return result.format === 'TD3' ? result : null
  } catch {
    return null
  }
}

function isFieldValid(result: ParseResult, field: FieldName): boolean {
  return result.details.find((detail) => detail.field === field)?.valid === true
}

function isFieldValueValid(result: ParseResult, field: FieldName, checkDigitField: FieldName): boolean {
  return Boolean(result.fields[field]) && isFieldValid(result, field) && isFieldValid(result, checkDigitField)
}

function toIsoDate(yymmdd: string, kind: 'birth' | 'expiry'): string | null {
  const yy = Number(yymmdd.slice(0, 2))
  const month = Number(yymmdd.slice(2, 4))
  const day = Number(yymmdd.slice(4, 6))
  if ([yy, month, day].some((part) => Number.isNaN(part))) return null

  const currentYY = new Date().getUTCFullYear() % 100
  const year = kind === 'birth' && yy > currentYY ? 1900 + yy : 2000 + yy

  const date = new Date(Date.UTC(year, month - 1, day))
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return null
  }
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${year}-${pad(month)}-${pad(day)}`
}

function toTitleCase(value: string): string {
  return value.toLowerCase().replace(/\b\p{L}/gu, (char) => char.toUpperCase())
}

// A "<" separator is often read as K, L, C, E or S and sticks to a name ("<WORKU" -> "SWORKU").
// The same name is printed on the data page, so use that to drop the extra letter.
// Allows for OCR losing the last letter of a printed word.
const isPrinted = (part: string, printedWords: string[]) =>
  printedWords.some((word) => word === part || (word.length >= 4 && part.length - word.length === 1 && part.startsWith(word)))

function correctName(mrzName: string, printedWords: string[]): string {
  return mrzName
    .split(' ')
    .map((part) => {
      if (printedWords.includes(part)) return part
      const trimmed = [
        part.replace(/^[KLCES]/, ''),
        part.replace(/[KLCES]$/, ''),
        part.replace(/^[KLCES]{2}/, ''),
        part.replace(/[KLCES]{2}$/, ''),
      ].filter((candidate) => candidate !== part && candidate.length >= 3)
      return trimmed.find((candidate) => isPrinted(candidate, printedWords)) ?? part
    })
    .join(' ')
}

const unreadable = (reason: string): PassportScanField => ({ value: null, verified: false, reason })

function buildScanResult(
  result: ParseResult,
  nationalityCode: string,
  passportIssueDate: PassportScanField,
  printedWords: string[],
): PassportScanResult {
  const passportNumber: PassportScanField = isFieldValueValid(result, 'documentNumber', 'documentNumberCheckDigit')
    ? { value: result.fields.documentNumber!, verified: true }
    : unreadable('Passport number failed its check digit.')

  const dateField = (
    valueField: 'birthDate' | 'expirationDate',
    checkField: 'birthDateCheckDigit' | 'expirationDateCheckDigit',
    kind: 'birth' | 'expiry',
    label: string,
  ): PassportScanField => {
    if (!isFieldValueValid(result, valueField, checkField)) {
      return unreadable(`${label} failed its check digit.`)
    }
    const iso = toIsoDate(result.fields[valueField]!, kind)
    return iso ? { value: iso, verified: true } : unreadable(`${label} is not a valid date.`)
  }

  const gender: PassportScanField = (() => {
    const sex = result.fields.sex
    if (!isFieldValid(result, 'sex') || !sex || !SEX_TO_GENDER[sex]) {
      return unreadable('Gender could not be read from the passport.')
    }
    return { value: SEX_TO_GENDER[sex], verified: true }
  })()

  const nationality: PassportScanField = (() => {
    // Read from the MRZ text itself: the parser returns nothing for codes it does not know.
    const code = nationalityCode.replace(/</g, '')
    if (!/^[A-Z]{1,3}$/.test(code)) {
      return unreadable('Nationality could not be read from the passport.')
    }
    const country = ISO3_TO_COUNTRY[code]
    return country
      ? { value: country, verified: true }
      : unreadable(`Nationality ${code} is not in the list. Select it manually.`)
  })()

  const name: PassportScanField = (() => {
    const lastName = result.fields.lastName
    const firstName = result.fields.firstName
    if (!isFieldValid(result, 'lastName') || !isFieldValid(result, 'firstName') || !lastName || !firstName) {
      return unreadable('Name could not be read from the passport.')
    }
    // Names have no check digit in the MRZ, so they are always flagged for a visual check.
    const possiblyTruncated = lastName.length + firstName.length + 2 >= NAME_TRUNCATION_LENGTH
    return {
      value: toTitleCase(`${correctName(firstName, printedWords)} ${correctName(lastName, printedWords)}`),
      verified: false,
      reason: possiblyTruncated
        ? 'The name may be cut off in the MRZ. Check it against the passport.'
        : 'Check the spelling of the name against the passport.',
    }
  })()

  return {
    name,
    passport_number: passportNumber,
    gender,
    date_of_birth: dateField('birthDate', 'birthDateCheckDigit', 'birth', 'Date of birth'),
    nationality,
    passport_issue_date: passportIssueDate,
    passport_expiry_date: dateField('expirationDate', 'expirationDateCheckDigit', 'expiry', 'Expiry date'),
  }
}

const ISSUE_LABEL = /issue|issued|[ée]mission|d[ée]livrance/i
const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
}

function toIsoCalendarDate(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day))
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null
  if (date.getTime() > Date.now()) return null
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${year}-${pad(month)}-${pad(day)}`
}

function toFullYear(digits: string): number {
  if (digits.length === 4) return Number(digits)
  const year = 2000 + Number(digits)
  return year > new Date().getUTCFullYear() ? year - 100 : year
}

function findDates(text: string): string[] {
  const dates: string[] = []
  const add = (date: string | null) => date && dates.push(date)

  for (const m of text.matchAll(/(\d{1,2})[\s./'-]+([A-Za-z]{3})[A-Za-z/]*[\s./'‘’-]+(\d{4}|\d{2})\b/g)) {
    const month = MONTHS[m[2].toLowerCase()]
    if (month) add(toIsoCalendarDate(toFullYear(m[3]), month, Number(m[1])))
  }
  for (const m of text.matchAll(/\b(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})\b/g)) {
    add(toIsoCalendarDate(toFullYear(m[3]), Number(m[2]), Number(m[1])))
  }
  return dates
}

// Passports are valid for 5 or 10 years, often ending the day before the anniversary.
function matchesValidity(issue: string, expiry: string): boolean {
  return [5, 10].some((years) => {
    const end = new Date(`${issue}T00:00:00Z`)
    end.setUTCFullYear(end.getUTCFullYear() + years)
    return Math.abs(end.getTime() - Date.parse(`${expiry}T00:00:00Z`)) <= 3 * 86_400_000
  })
}

function findIssueDate(text: string, birth: string | null, expiry: string | null): string | null {
  const plausible = (date: string) => date !== birth && (!birth || date > birth) && (!expiry || date < expiry)

  // The date that fits the expiry date is reliable even when the label is unreadable.
  if (expiry) {
    const match = findDates(text).find((date) => plausible(date) && matchesValidity(date, expiry))
    if (match) return match
  }

  const lines = text.split(/\r?\n/)
  for (let i = 0; i < lines.length; i++) {
    if (!ISSUE_LABEL.test(lines[i])) continue
    const date = findDates(`${lines[i]}\n${lines[i + 1] ?? ''}`).find(plausible)
    if (date) return date
  }
  return null
}

// The printed details beside the photo first, which is quick. The whole page only if that finds no date.
const PAGE_PASSES = [
  { x: 0.25, y: 0.08, w: 0.75, h: 0.56, mode: Tesseract.PSM.AUTO },
  { x: 0, y: 0, w: 1, h: 1, mode: Tesseract.PSM.SINGLE_BLOCK },
]

async function readDataPage(
  source: ScanImage,
  rotation: number,
  birth: string | null,
  expiry: string | null,
  nameParts: string[],
): Promise<{ issueDate: PassportScanField; words: string[] }> {
  const page = rotation ? source.clone().rotate(rotation) : source
  const { width, height } = page.bitmap
  let text = ''
  // Words from the two bottom code lines are left out, so they cannot confirm their own mistakes.
  const printedWords = () =>
    text
      .split(/\r?\n/)
      .filter((line) => !line.includes('<<'))
      .join(' ')
      .toUpperCase()
      .split(/[^A-Z]+/)
      .filter((word) => word.length >= 3)

  try {
    for (const pass of PAGE_PASSES) {
      const crop = page.clone().crop({
        x: Math.floor(width * pass.x),
        y: Math.floor(height * pass.y),
        w: Math.floor(width * pass.w),
        h: Math.floor(height * pass.h),
      })
      crop.resize({ w: 1600 }).normalize()
      const buffer = await crop.getBuffer('image/png')

      text += `\n${await runOnWorker(async (worker) => {
        await worker.setParameters({ tessedit_pageseg_mode: pass.mode, tessedit_char_whitelist: '' })
        return (await worker.recognize(buffer)).data.text
      })}`
      const words = printedWords()
      const namesConfirmed = nameParts.every((part) => isPrinted(correctName(part, words), words))
      if (namesConfirmed && findIssueDate(text, birth, expiry)) break
    }
  } catch (error) {
    console.warn('Passport data page could not be read:', error instanceof Error ? error.message : error)
  }

  const value = findIssueDate(text, birth, expiry)
  return {
    issueDate: value
      ? { value, verified: false, reason: 'Read from the printed data page. Check it against the passport.' }
      : unreadable('Issue date was not found on the data page.'),
    words: printedWords(),
  }
}

// Loading the OCR engine takes several seconds, so do it before the first upload.
export function warmPassportScanner(): void {
  getWorker().catch((error) => console.warn('Passport scanner could not start:', error.message))
}

export async function scanPassportImage(image: Buffer): Promise<PassportScanResult | null> {
  const source = await loadImage(image)
  const { first, fallbackFirst, second, rotation } = await recognizeMrzLines(source)
  if (!second || rotation === null) return null

  const result = parseTd3([first ?? fallbackFirst ?? 'P<'.padEnd(TD3_LINE_LENGTH, '<'), second])
  if (!result) return null

  const birth = result.fields.birthDate ? toIsoDate(result.fields.birthDate, 'birth') : null
  const expiry = result.fields.expirationDate ? toIsoDate(result.fields.expirationDate, 'expiry') : null
  const nameParts = `${result.fields.firstName ?? ''} ${result.fields.lastName ?? ''}`.split(' ').filter(Boolean)
  const { issueDate, words } = await readDataPage(source, rotation, birth, expiry, nameParts)

  const scan = buildScanResult(result, second.slice(10, 13), issueDate, words)
  // A result with no verified number or date is noise rather than a passport.
  const hasVerifiedData = [scan.passport_number, scan.date_of_birth, scan.passport_expiry_date].some(
    (field) => field.verified,
  )
  return hasVerifiedData ? scan : null
}
