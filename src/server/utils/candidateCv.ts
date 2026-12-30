import fs from 'fs'
import path from 'path'
import PDFDocument from 'pdfkit'
import { Jimp } from 'jimp'
import type { Candidate } from '../db/queries/candidateQueries'
import { parseSkillLevel } from '../../utils/skillLevel'
import { CV_LOGO } from './cvLogo'

const PAGE_WIDTH = 595.28
const PAGE_HEIGHT = 841.89
const BRAND_HEIGHT = 76
const HEADER_HEIGHT = BRAND_HEIGHT + 132
const SIDEBAR_WIDTH = 188
const PADDING = 26
const BOTTOM_LIMIT = PAGE_HEIGHT - 40

const COLORS = {
  header: '#1f2a44',
  accent: '#2a85ff',
  brandBlue: '#0b4ea2',
  brandGreen: '#a9c23f',
  sidebar: '#f2f4f8',
  text: '#1f2937',
  muted: '#6b7280',
  rule: '#d7dce5',
  white: '#ffffff',
}

// The built-in PDF fonts only cover Latin text, so other scripts are removed instead of printing garbled.
function clean(value: unknown): string {
  if (value === null || value === undefined) return ''
  return String(value)
    .replace(/[^\x20-\x7E\u00A0-\u00FF\u2013\u2014\u2018\u2019\u201C\u201D]/g, '')
    .replace(/(\s*,)+\s*,/g, ',')
    .replace(/^[\s,]+|[\s,]+$/g, '')
    .replace(/\s+/g, ' ')
}

function formatDate(value: unknown): string {
  if (!value) return ''
  const date =
    value instanceof Date ? value : new Date(`${String(value).slice(0, 10)}T00:00:00`)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' })
}

function toList(value: unknown): string[] {
  return clean(value)
    .replace(/[{}[\]"\\]/g, '')
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item && item !== '-')
}

function joinWords(items: string[]): string {
  if (items.length < 2) return items.join('')
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
}

function buildSummary(candidate: Candidate, skills: string[], languages: string[]): string {
  const name = clean(candidate.name)
  const jobCategory = clean(candidate.job_category)
  const nationality = clean(candidate.nationality)
  const education = clean(candidate.education_level)
  const workCountry = clean(candidate.preferred_work_country)
  const sentences: string[] = []

  if (jobCategory) sentences.push(`${name} is a candidate in the ${jobCategory} category.`)
  if (nationality) sentences.push(`Nationality: ${nationality}.`)
  if (education) sentences.push(`Education level: ${education}.`)
  if (languages.length) sentences.push(`Speaks ${joinWords(languages)}.`)
  if (skills.length) sentences.push(`Skills include ${joinWords(skills.slice(0, 5))}.`)
  if (workCountry) sentences.push(`Preferred work country: ${workCountry}.`)

  return sentences.join(' ')
}

async function loadPhoto(filename: string | null, photosDir: string): Promise<Buffer | null> {
  if (!filename) return null
  try {
    const file = await fs.promises.readFile(path.join(photosDir, path.basename(filename)))
    const image = await Jimp.read(file)
    image.cover({ w: 360, h: 360 })
    return await image.getBuffer('image/jpeg')
  } catch (error) {
    console.warn('CV photo could not be loaded:', error instanceof Error ? error.message : error)
    return null
  }
}

async function loadPassport(filename: string | null, passportsDir: string): Promise<Buffer | null> {
  if (!filename) return null
  try {
    const file = await fs.promises.readFile(path.join(passportsDir, path.basename(filename)))
    const image = await Jimp.read(file)
    if (Math.max(image.width, image.height) > 1800) image.scaleToFit({ w: 1800, h: 1800 })
    return await image.getBuffer('image/jpeg')
  } catch (error) {
    console.warn('CV passport image could not be loaded:', error instanceof Error ? error.message : error)
    return null
  }
}

export async function generateCandidateCv(candidate: Candidate, photosDir: string, passportsDir: string): Promise<Buffer> {
  const passport = await loadPassport(candidate.passport_image, passportsDir)
  const photo = await loadPhoto(candidate.profile_picture, photosDir)
  const skills = toList(parseSkillLevel(candidate.skill_level))
  const languages = toList(candidate.language_skills)

  const doc = new PDFDocument({
    size: 'A4',
    margin: 0,
    // Needed to move between pages while filling the two columns.
    bufferPages: true,
    info: { Title: `CV - ${clean(candidate.name)}`, Author: 'True Touch' },
  })
  const chunks: Buffer[] = []
  const finished = new Promise<Buffer>((resolve, reject) => {
    doc.on('data', (chunk: Buffer) => chunks.push(chunk))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)
  })

  const drawSidebarBackground = (top: number) => {
    doc.rect(0, top, SIDEBAR_WIDTH, PAGE_HEIGHT - top).fill(COLORS.sidebar)
  }

  // Header
  doc.image(CV_LOGO, PADDING - 4, 10, { height: 54 })
  doc
    .font('Helvetica-Bold')
    .fontSize(9)
    .fillColor(COLORS.brandBlue)
    .text('CURRICULUM VITAE', PAGE_WIDTH - PADDING - 200, 33, { width: 200, align: 'right', characterSpacing: 2 })
  doc.rect(0, BRAND_HEIGHT - 4, SIDEBAR_WIDTH, 4).fill(COLORS.brandGreen)
  doc.rect(SIDEBAR_WIDTH, BRAND_HEIGHT - 4, PAGE_WIDTH - SIDEBAR_WIDTH, 4).fill(COLORS.brandBlue)
  doc.rect(0, BRAND_HEIGHT, PAGE_WIDTH, HEADER_HEIGHT - BRAND_HEIGHT).fill(COLORS.header)
  drawSidebarBackground(HEADER_HEIGHT)

  const photoCenterX = SIDEBAR_WIDTH / 2
  const photoCenterY = BRAND_HEIGHT + (HEADER_HEIGHT - BRAND_HEIGHT) / 2
  const radius = 50
  if (photo) {
    doc.save()
    doc.circle(photoCenterX, photoCenterY, radius).clip()
    doc.image(photo, photoCenterX - radius, photoCenterY - radius, { width: radius * 2, height: radius * 2 })
    doc.restore()
  } else {
    const initials = clean(candidate.name)
      .split(' ')
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('')
    doc.circle(photoCenterX, photoCenterY, radius).fill(COLORS.accent)
    doc
      .font('Helvetica-Bold')
      .fontSize(30)
      .fillColor(COLORS.white)
      .text(initials, photoCenterX - radius, photoCenterY - 14, { width: radius * 2, align: 'center' })
  }
  doc.circle(photoCenterX, photoCenterY, radius).lineWidth(3).stroke(COLORS.white)

  const nameX = SIDEBAR_WIDTH + PADDING
  const nameWidth = PAGE_WIDTH - nameX - PADDING
  doc.font('Helvetica-Bold').fontSize(25).fillColor(COLORS.white)
  const name = clean(candidate.name) || 'Candidate'
  const nameHeight = Math.min(doc.heightOfString(name, { width: nameWidth }), 60)
  const nameY = photoCenterY - (nameHeight + 24) / 2
  doc.text(name, nameX, nameY, { width: nameWidth, height: 60, ellipsis: true })
  doc
    .font('Helvetica')
    .fontSize(13)
    .fillColor('#a9c9ff')
    .text(clean(candidate.job_category), nameX, nameY + nameHeight + 6, { width: nameWidth })

  // Each column keeps its own position and can continue on the second page.
  const createColumn = (x: number, width: number) => {
    let page = 0
    let y = HEADER_HEIGHT + PADDING

    const ensureSpace = (height: number) => {
      doc.switchToPage(page)
      if (y + height <= BOTTOM_LIMIT) return
      page += 1
      y = 40
      if (page >= doc.bufferedPageRange().count) {
        doc.addPage()
        drawSidebarBackground(0)
      }
      doc.switchToPage(page)
    }

    const write = (text: string, options: { font?: string; size?: number; color?: string; gap?: number } = {}) => {
      const { font = 'Helvetica', size = 10, color = COLORS.text, gap = 4 } = options
      doc.font(font).fontSize(size)
      const height = doc.heightOfString(text, { width, lineGap: 2 })
      ensureSpace(height)
      doc.font(font).fontSize(size).fillColor(color).text(text, x, y, { width, lineGap: 2 })
      y += height + gap
    }

    const heading = (title: string) => {
      ensureSpace(46)
      write(title.toUpperCase(), { font: 'Helvetica-Bold', size: 11, color: COLORS.header, gap: 3 })
      doc.moveTo(x, y).lineTo(x + width, y).lineWidth(1).stroke(COLORS.rule)
      doc.moveTo(x, y).lineTo(x + 28, y).lineWidth(2).stroke(COLORS.accent)
      y += 9
    }

    const space = (height = 14) => {
      y += height
    }

    const grid = (entries: [string, string][]) => {
      const columnWidth = (width - 16) / 2
      for (let i = 0; i < entries.length; i += 2) {
        const row = entries.slice(i, i + 2)
        doc.font('Helvetica').fontSize(10)
        const height = Math.max(...row.map(([, value]) => doc.heightOfString(value, { width: columnWidth }))) + 22
        ensureSpace(height)
        row.forEach(([label, value], index) => {
          const cellX = x + index * (columnWidth + 16)
          doc.font('Helvetica').fontSize(8).fillColor(COLORS.muted).text(label.toUpperCase(), cellX, y, { width: columnWidth })
          doc.fontSize(10).fillColor(COLORS.text).text(value, cellX, y + 11, { width: columnWidth })
        })
        y += height
      }
    }

    return { write, heading, space, grid }
  }

  const sidebar = createColumn(PADDING - 4, SIDEBAR_WIDTH - (PADDING - 4) * 2)
  const phone = clean(candidate.phone_number)
  const city = [clean(candidate.city), clean(candidate.country)].filter(Boolean).join(', ')
  if (phone || city) {
    sidebar.heading('Contact')
    if (phone) {
      sidebar.write('Phone', { size: 8, color: COLORS.muted, gap: 1 })
      sidebar.write(phone, { gap: 7 })
    }
    if (city) {
      sidebar.write('Address', { size: 8, color: COLORS.muted, gap: 1 })
      sidebar.write(city, { gap: 7 })
    }
    sidebar.space()
  }
  if (languages.length) {
    sidebar.heading('Languages')
    languages.forEach((language) => sidebar.write(`\u2022  ${language}`))
    sidebar.space()
  }
  if (skills.length) {
    sidebar.heading('Skills')
    skills.forEach((skill) => sidebar.write(`\u2022  ${skill}`))
  }

  const main = createColumn(SIDEBAR_WIDTH + PADDING, PAGE_WIDTH - SIDEBAR_WIDTH - PADDING * 2)
  const summary = buildSummary(candidate, skills, languages)
  if (summary) {
    main.heading('Profile')
    main.write(summary)
    main.space()
  }

  const personal: [string, string][] = (
    [
      ['Date of birth', formatDate(candidate.date_of_birth)],
      ['Gender', clean(candidate.gender)],
      ['Nationality', clean(candidate.nationality)],
      ['Marital status', clean(candidate.marital_status)],
      ['Number of children', candidate.number_of_children != null ? String(candidate.number_of_children) : ''],
      ['Religion', clean(candidate.religion)],
      ['Passport number', clean(candidate.passport_number)],
      ['Passport issue', formatDate(candidate.passport_issue_date)],
      ['Passport expiry', formatDate(candidate.passport_expiry_date)],
      ['Weight (kg)', clean(candidate.weight)],
      ['Height (cm)', clean(candidate.height)],
      [
        'Monthly salary',
        candidate.monthly_salary ? `${candidate.monthly_salary} ${clean(candidate.monthly_salary_currency || 'ETB')}` : '',
      ],
    ] as [string, string][]
  ).filter(([, value]) => value)
  if (personal.length) {
    main.heading('Personal details')
    main.grid(personal)
    main.space()
  }

  const sections: [string, string][] = [
    ['Education', clean(candidate.education_level)],
    ['Preferred work country', clean(candidate.preferred_work_country)],
    ['Current location', clean(candidate.current_location)],
  ]
  sections
    .filter(([, value]) => value)
    .forEach(([title, value]) => {
      main.heading(title)
      main.write(value)
      main.space()
    })

  const experienceEntries = (candidate.experience_entries ?? []).map((entry, index) => [
    `Experience ${index + 1}`,
    `${clean(entry.country)}, ${entry.years} year(s)`,
  ])
  const experience: [string, string][] = (
    [['Experience', clean(candidate.experience)], ...experienceEntries] as [string, string][]
  ).filter(([, value]) => value)
  if (experience.length) {
    main.heading('Experience')
    main.grid(experience)
    main.space()
  }

  const contracted: [string, string][] = (
    [
      ['Full name', clean(candidate.contracted_person_name)],
      ['Title', clean(candidate.contracted_person_title)],
      ['Address', clean(candidate.contracted_person_address)],
      ['Phone No', clean(candidate.contracted_person_phone)],
    ] as [string, string][]
  ).filter(([, value]) => value)
  if (contracted.length) {
    main.heading('Person contracted at the time of the accident')
    main.grid(contracted)
    main.space()
  }

  if (passport) {
    doc.addPage()
    doc
      .font('Helvetica-Bold')
      .fontSize(14)
      .fillColor(COLORS.header)
      .text('PASSPORT COPY', PADDING, 36, { width: PAGE_WIDTH - PADDING * 2 })
    doc.rect(PADDING, 58, 28, 2).fill(COLORS.accent)
    doc.image(passport, PADDING, 80, {
      fit: [PAGE_WIDTH - PADDING * 2, BOTTOM_LIMIT - 80],
      align: 'center',
    })
  }

  doc.end()
  return finished
}
