import Tesseract from 'tesseract.js'
import { parse as parseMrz, type FieldName, type ParseResult } from 'mrz'

export type PassportScanFieldName =
  | 'name'
  | 'passport_number'
  | 'gender'
  | 'date_of_birth'
  | 'nationality'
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

function findTd3Lines(text: string): [string, string] | null {
  const lines = text
    .replace(/[«‹]/g, '<')
    .split(/\r?\n/)
    .map((line) => line.toUpperCase().replace(/[^A-Z0-9<]/g, ''))

  for (let i = 0; i < lines.length - 1; i++) {
    const first = lines[i]
    const second = lines[i + 1]
    if (first.length === TD3_LINE_LENGTH && second.length === TD3_LINE_LENGTH && first.startsWith('P')) {
      return [first, second]
    }
  }
  return null
}

function recognizeMrzLines(image: Buffer): Promise<[string, string] | null> {
  return runOnWorker(async (worker) => {
    await worker.setParameters({
      tessedit_pageseg_mode: Tesseract.PSM.AUTO,
      tessedit_char_whitelist: '',
    })
    const fullPage = await worker.recognize(image)
    const fromFullPage = findTd3Lines(fullPage.data.text)
    if (fromFullPage) return fromFullPage

    try {
      await worker.setParameters({
        tessedit_pageseg_mode: Tesseract.PSM.SINGLE_BLOCK,
        tessedit_char_whitelist: MRZ_CHARACTERS,
      })
      const mrzOnly = await worker.recognize(image)
      return findTd3Lines(mrzOnly.data.text)
    } finally {
      await worker.setParameters({
        tessedit_pageseg_mode: Tesseract.PSM.AUTO,
        tessedit_char_whitelist: '',
      })
    }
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

const unreadable = (reason: string): PassportScanField => ({ value: null, verified: false, reason })

function buildScanResult(result: ParseResult): PassportScanResult {
  const compositeValid = isFieldValid(result, 'compositeCheckDigit')
  const compositeFailure = 'MRZ checksum did not match. Check this field against the passport.'

  const passportNumber: PassportScanField = !isFieldValueValid(result, 'documentNumber', 'documentNumberCheckDigit')
    ? unreadable('Passport number failed its check digit.')
    : !compositeValid
      ? unreadable(compositeFailure)
      : { value: result.fields.documentNumber!, verified: true }

  const dateField = (
    valueField: 'birthDate' | 'expirationDate',
    checkField: 'birthDateCheckDigit' | 'expirationDateCheckDigit',
    kind: 'birth' | 'expiry',
    label: string,
  ): PassportScanField => {
    if (!isFieldValueValid(result, valueField, checkField)) {
      return unreadable(`${label} failed its check digit.`)
    }
    if (!compositeValid) return unreadable(compositeFailure)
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
    const code = result.fields.nationality
    if (!isFieldValid(result, 'nationality') || !code) {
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
    const possiblyTruncated = lastName.length + firstName.length + 2 >= NAME_TRUNCATION_LENGTH
    return {
      value: toTitleCase(`${firstName} ${lastName}`),
      verified: !possiblyTruncated,
      reason: possiblyTruncated ? 'The name may be cut off in the MRZ. Check it against the passport.' : undefined,
    }
  })()

  return {
    name,
    passport_number: passportNumber,
    gender,
    date_of_birth: dateField('birthDate', 'birthDateCheckDigit', 'birth', 'Date of birth'),
    nationality,
    passport_expiry_date: dateField('expirationDate', 'expirationDateCheckDigit', 'expiry', 'Expiry date'),
  }
}

export async function scanPassportImage(image: Buffer): Promise<PassportScanResult | null> {
  const lines = await recognizeMrzLines(image)
  if (!lines) return null
  const result = parseTd3(lines)
  if (!result) return null
  return buildScanResult(result)
}
