import { Router, type Request, type Response } from 'express'
import multer from 'multer'
import type { File } from 'multer'
import path from 'path'
import fs from 'fs'
import FormData from 'form-data'
import axios from 'axios'
import {
  getAllCandidates,
  getCandidateById,
  searchCandidates,
  filterCandidates,
  createCandidate,
  updateCandidate,
  deleteCandidate,
  getCandidatesForPartnership,
  findCandidateIdByPassportNumber,
} from '../../db/queries/candidateQueries'
import { validateSession } from '../../middleware/validateSession'
import { scanPassportImage } from '../../utils/passportScan'
import { generateCandidateCv } from '../../utils/candidateCv'
import { getPartnershipIdByUserId } from '../../db/queries/partnershipQueries'

declare global {
  namespace Express {
    interface Request {
      file?: File
      files?: File[]
    }
  }
}

const router = Router()

// Configure multer for file uploads
const uploadsBaseDir = path.join(process.cwd(), 'uploads')
const profilePicturesDir = path.join(uploadsBaseDir, 'candidates', 'profile_pictures')
const cvsDir = path.join(uploadsBaseDir, 'candidates', 'cvs')
const introVideosDir = path.join(uploadsBaseDir, 'candidates', 'intro_videos')
// Kept outside uploads/ because that directory is served without authentication.
const passportsDir = path.join(process.cwd(), 'private', 'passports')

;[profilePicturesDir, cvsDir, introVideosDir, passportsDir].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }
})

const createStorage = (destination: string) =>
  multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, destination)
    },
    filename: (req, file, cb) => {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9)
      const ext = path.extname(file.originalname)
      const name = file.fieldname === 'profilePicture' ? 'profile' : 'resume'
      cb(null, `${name}-${uniqueSuffix}${ext}`)
    },
  })

const profilePictureUpload = multer({
  storage: createStorage(profilePicturesDir),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true)
    } else {
      cb(new Error('Profile picture must be an image file'))
    }
  },
})

const resumeUpload = multer({
  storage: createStorage(cvsDir),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const validTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain']
    if (validTypes.includes(file.mimetype)) {
      cb(null, true)
    } else {
      cb(new Error('Resume must be PDF, DOC, DOCX, or TXT'))
    }
  },
})

const PASSPORT_EXTENSIONS: Record<string, string> = { 'image/jpeg': '.jpg', 'image/png': '.png' }
const isPassportMimeType = (mimetype: string) => mimetype === 'image/jpeg' || mimetype === 'image/png'

const candidateFileStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (file.fieldname === 'passport') {
      cb(null, passportsDir)
    } else if (file.fieldname === 'introVideo') {
      cb(null, introVideosDir)
    } else {
      cb(null, profilePicturesDir)
    }
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9)
    if (file.fieldname === 'passport') {
      cb(null, `passport-${uniqueSuffix}${PASSPORT_EXTENSIONS[file.mimetype]}`)
      return
    }
    const ext = path.extname(file.originalname)
    const name = file.fieldname === 'profilePicture' ? 'profile' : file.fieldname === 'introVideo' ? 'intro' : 'resume'
    cb(null, `${name}-${uniqueSuffix}${ext}`)
  },
})

const INTRO_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime']

const upload = multer({
  storage: candidateFileStorage,
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.fieldname === 'passport') {
      if (isPassportMimeType(file.mimetype)) {
        cb(null, true)
      } else {
        cb(new Error('Passport must be a JPG or PNG image'))
      }
    } else if (file.fieldname === 'profilePicture') {
      if (file.mimetype.startsWith('image/')) {
        cb(null, true)
      } else {
        cb(new Error('Profile picture must be an image file'))
      }
    } else if (file.fieldname === 'introVideo') {
      if (INTRO_VIDEO_TYPES.includes(file.mimetype)) {
        cb(null, true)
      } else {
        cb(new Error('Intro video must be MP4, WebM, or MOV'))
      }
    } else if (file.fieldname === 'resume') {
      const validTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain']
      if (validTypes.includes(file.mimetype)) {
        cb(null, true)
      } else {
        cb(new Error('Resume must be PDF, DOC, DOCX, or TXT'))
      }
    } else {
      cb(new Error('Invalid file field'))
    }
  },
})

const passportScanUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (isPassportMimeType(file.mimetype)) {
      cb(null, true)
    } else {
      cb(new Error('Passport must be a JPG or PNG image'))
    }
  },
})

const PASSPORT_DUPLICATE_MESSAGE = 'A candidate with this passport number already exists'
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

function hasJpegOrPngSignature(header: Buffer): boolean {
  const isJpeg = header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff
  return isJpeg || header.subarray(0, 8).equals(PNG_SIGNATURE)
}

async function isJpegOrPngFile(file: File): Promise<boolean> {
  const header = Buffer.alloc(8)
  const handle = await fs.promises.open(file.path, 'r')
  try {
    await handle.read(header, 0, 8, 0)
  } finally {
    await handle.close()
  }
  return hasJpegOrPngSignature(header)
}

async function removePassportFile(filename: string | null | undefined): Promise<void> {
  if (!filename) return
  await fs.promises.unlink(path.join(passportsDir, path.basename(filename))).catch(() => undefined)
}

async function removeIntroVideoFile(filename: string | null | undefined): Promise<void> {
  if (!filename) return
  await fs.promises.unlink(path.join(introVideosDir, path.basename(filename))).catch(() => undefined)
}

router.get('/', async (req, res) => {
  try {
    const {
      search,
      page: pageStr,
      limit: limitStr,
      partnership_id: partnershipId,
      status,
      ...filters
    } = req.query
    const page = Math.max(1, parseInt(pageStr as string) || 1)
    const limit = Math.min(100, parseInt(limitStr as string) || 10)
    const offset = (page - 1) * limit

    let candidates

    if (partnershipId && typeof partnershipId === 'string' && !search && Object.keys(filters).length === 0) {
      candidates = await getCandidatesForPartnership(partnershipId)
    } else if (search && typeof search === 'string') {
      candidates = await searchCandidates(search)
    } else if (Object.keys(filters).length > 0) {
      candidates = await filterCandidates(filters as any)
    } else {
      candidates = await getAllCandidates()
    }

    if (typeof status === 'string' && status) {
      candidates = candidates.filter((candidate) => candidate.status?.toLowerCase() === status.toLowerCase())
    }

    const total = candidates?.length || 0
    const paginatedData = candidates?.slice(offset, offset + limit) || []

    res.json({ success: true, data: paginatedData, total, page, limit })
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error)
    console.error('Error fetching candidates:', errorMsg, error)
    res.status(500).json({ success: false, error: 'Failed to fetch candidates', details: errorMsg })
  }
})

router.get('/:candidateId', async (req, res) => {
  try {
    const candidate = await getCandidateById(req.params.candidateId)

    if (!candidate) {
      return res.status(404).json({ success: false, error: 'Candidate not found' })
    }

    res.json({ success: true, data: candidate })
  } catch (error) {
    console.error('Error fetching candidate:', error)
    res.status(500).json({ success: false, error: 'Failed to fetch candidate' })
  }
})

router.post('/', validateSession, (req: Request, res: Response, next) => {
  upload.fields([{ name: 'profilePicture', maxCount: 1 }, { name: 'resume', maxCount: 1 }, { name: 'passport', maxCount: 1 }, { name: 'introVideo', maxCount: 1 }])(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message })
    next()
  })
}, async (req: Request, res: Response) => {
  const passportFile = (req.files as any)?.passport?.[0] as File | undefined
  const introVideoFile = (req.files as any)?.introVideo?.[0] as File | undefined
  try {
    const files = req.files as any
    const data: any = { ...req.body }
    delete data.passport_image
    delete data.passport_removed
    delete data.intro_video

    if (!passportFile || !(await isJpegOrPngFile(passportFile))) {
      await removePassportFile(passportFile?.filename)
      await removeIntroVideoFile(introVideoFile?.filename)
      return res.status(400).json({ success: false, error: 'A JPG or PNG passport image is required' })
    }
    data.passport_image = passportFile.filename

    if (data.passport_number && (await findCandidateIdByPassportNumber(data.passport_number))) {
      await removePassportFile(passportFile.filename)
      await removeIntroVideoFile(introVideoFile?.filename)
      return res.status(409).json({ success: false, error: PASSPORT_DUPLICATE_MESSAGE })
    }

    if (files?.profilePicture?.[0]) {
      const file = files.profilePicture[0]
      data.profile_picture = file.filename
      console.log('[CANDIDATE CREATE] Saving profile_picture filename:', file.filename)
    } else if (data.profile_picture) {
      console.log('[CANDIDATE CREATE] Keeping existing profile_picture:', data.profile_picture)
    }

    if (introVideoFile) {
      data.intro_video = introVideoFile.filename
    }

    if (files?.resume?.[0]) {
      data.resume_url = files.resume[0].filename
      console.log('[CANDIDATE CREATE] Saving resume_url (cv) to PostgreSQL:', files.resume[0].filename)
    } else if (data.resume_url) {
      console.log('[CANDIDATE CREATE] Saving resume_url (cv) to PostgreSQL:', data.resume_url)
    }

    // Convert password to password_hash for consistency
    if (data.password) {
      data.password_hash = data.password
      delete data.password
    }

    const candidate = await createCandidate(data)

    // Create notifications for all admin users
    try {
      const poolModule = await import('../../db/config')
      const dbPool = poolModule.default
      const adminUsers = await dbPool.query(
        'SELECT user_id FROM users WHERE authority = $1 AND is_active = true',
        ['admin']
      )

      if (adminUsers.rows.length > 0) {
        for (const admin of adminUsers.rows) {
          await dbPool.query(
            `INSERT INTO notifications (
              user_id, target, description, type, status, location, location_label, image_url,
              related_entity_id, related_entity_type
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
            [
              admin.user_id,
              data.name || 'New Candidate',
              `New candidate added: ${data.name || 'Unnamed'}`,
              1,
              'new',
              'Candidates',
              'Candidates',
              '/img/icons/candidate.png',
              candidate.candidate_id,
              'candidate'
            ]
          )
        }
      }
    } catch (notificationError) {
      console.error('Error creating notifications for admins:', notificationError)
      // Continue regardless, the candidate was created successfully
    }

    res.status(201).json({ success: true, data: candidate })
  } catch (error) {
    await removePassportFile(passportFile?.filename)
    await removeIntroVideoFile(introVideoFile?.filename)
    console.error('Error creating candidate:', error)
    const message = error instanceof Error ? error.message : 'Failed to create candidate'
    const statusCode = message.includes('required') ? 400 : 500
    res.status(statusCode).json({ success: false, error: message })
  }
})

router.put('/:candidateId', validateSession, (req: Request, res: Response, next) => {
  upload.fields([{ name: 'profilePicture', maxCount: 1 }, { name: 'resume', maxCount: 1 }, { name: 'passport', maxCount: 1 }, { name: 'introVideo', maxCount: 1 }])(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message })
    next()
  })
}, async (req: Request, res: Response) => {
  const passportFile = (req.files as any)?.passport?.[0] as File | undefined
  const removePassport = req.body.passport_removed === 'true'
  const introVideoFile = (req.files as any)?.introVideo?.[0] as File | undefined
  try {
    const files = req.files as any
    const data: any = { ...req.body }
    delete data.passport_image
    delete data.passport_removed
    delete data.intro_video
    if (data.number_of_children === '') data.number_of_children = null

    if (passportFile) {
      if (!(await isJpegOrPngFile(passportFile))) {
        await removePassportFile(passportFile.filename)
        return res.status(400).json({ success: false, error: 'A JPG or PNG passport image is required' })
      }
      data.passport_image = passportFile.filename
    } else if (removePassport) {
      data.passport_image = null
    }

    if (data.passport_number && (await findCandidateIdByPassportNumber(data.passport_number, req.params.candidateId))) {
      await removePassportFile(passportFile?.filename)
      await removeIntroVideoFile(introVideoFile?.filename)
      return res.status(409).json({ success: false, error: PASSPORT_DUPLICATE_MESSAGE })
    }

    const previous = passportFile || removePassport || introVideoFile ? await getCandidateById(req.params.candidateId) : null

    if (files?.profilePicture?.[0]) {
      const file = files.profilePicture[0]
      data.profile_picture = file.filename
      console.log('[CANDIDATE UPDATE] Saving profile_picture filename:', file.filename)
    } else if (data.profile_picture) {
      console.log('[CANDIDATE UPDATE] Keeping existing profile_picture:', data.profile_picture)
    }

    if (introVideoFile) {
      data.intro_video = introVideoFile.filename
    }

    if (files?.resume?.[0]) {
      data.resume_url = files.resume[0].filename
      console.log('[CANDIDATE UPDATE] Saving resume_url (cv) to PostgreSQL:', files.resume[0].filename)
    } else if (data.resume_url) {
      console.log('[CANDIDATE UPDATE] Saving resume_url (cv) to PostgreSQL:', data.resume_url)
    }

    // Convert password to password_hash for consistency
    if (data.password) {
      data.password_hash = data.password
      delete data.password
    }

    const candidate = await updateCandidate(req.params.candidateId, data)
    if (!candidate) {
      await removePassportFile(passportFile?.filename)
      await removeIntroVideoFile(introVideoFile?.filename)
      return res.status(404).json({ success: false, error: 'Candidate not found' })
    }
    if (previous?.passport_image && previous.passport_image !== candidate.passport_image) {
      await removePassportFile(previous.passport_image)
    }
    if (previous?.intro_video && previous.intro_video !== candidate.intro_video) {
      await removeIntroVideoFile(previous.intro_video)
    }
    res.json({ success: true, data: candidate })
  } catch (error) {
    await removePassportFile(passportFile?.filename)
    await removeIntroVideoFile(introVideoFile?.filename)
    console.error('Error updating candidate:', error)
    const message = error instanceof Error ? error.message : 'Failed to update candidate'
    res.status(500).json({ success: false, error: message })
  }
})

router.delete('/:candidateId', async (req, res) => {
  try {
    const success = await deleteCandidate(req.params.candidateId)

    if (!success) {
      return res.status(404).json({ success: false, error: 'Candidate not found' })
    }

    res.json({ success: true })
  } catch (error) {
    console.error('Error deleting candidate:', error)
    res.status(500).json({ success: false, error: 'Failed to delete candidate' })
  }
})


router.post('/passport/scan', validateSession, (req: Request, res: Response, next) => {
  passportScanUpload.single('passport')(req, res, (err) => {
    if (err) return res.status(400).json({ success: false, error: err.message })
    next()
  })
}, async (req: Request, res: Response) => {
  const file = req.file
  if (!file || !hasJpegOrPngSignature(file.buffer.subarray(0, 8))) {
    return res.status(400).json({ success: false, error: 'A JPG or PNG passport image is required' })
  }
  try {
    const scan = await scanPassportImage(file.buffer)
    if (!scan) {
      return res.status(422).json({ success: false, error: 'No passport machine-readable zone was found in this image' })
    }
    res.json({ success: true, data: scan })
  } catch (error) {
    console.error('Error scanning passport:', error)
    res.status(500).json({ success: false, error: 'Passport scan failed' })
  }
})

// Built from the saved record on every request, so it always matches the latest candidate data.
router.get('/:candidateId/cv', validateSession, async (req: Request, res: Response) => {
  try {
    const candidate = await getCandidateById(req.params.candidateId)
    if (!candidate) {
      return res.status(404).json({ success: false, error: 'Candidate not found' })
    }

    // Partnership users may only open candidates that are visible to their partnership.
    const user = (req as any).user
    if (user?.role === 'partnership') {
      const partnershipId = await getPartnershipIdByUserId(user.user_id)
      const visible = partnershipId ? await getCandidatesForPartnership(partnershipId) : []
      if (!visible.some((item) => item.candidate_id === candidate.candidate_id)) {
        return res.status(403).json({ success: false, error: 'You do not have access to this candidate' })
      }
    }

    const pdf = await generateCandidateCv(candidate, profilePicturesDir, passportsDir)
    const safeName = (candidate.name || '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'Candidate'
    const disposition = req.query.download === '1' ? 'attachment' : 'inline'
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', `${disposition}; filename="${safeName}_CV.pdf"`)
    res.setHeader('Cache-Control', 'private, no-store')
    res.send(pdf)
  } catch (error) {
    console.error('Error generating CV:', error)
    res.status(500).json({ success: false, error: 'Failed to generate CV' })
  }
})

router.get('/:candidateId/passport', validateSession, async (req: Request, res: Response) => {
  try {
    const candidate = await getCandidateById(req.params.candidateId)
    if (!candidate) {
      return res.status(404).json({ success: false, error: 'Candidate not found' })
    }

    const user = (req as any).user
    if (user?.role === 'partnership') {
      const partnershipId = await getPartnershipIdByUserId(user.user_id)
      const visible = partnershipId ? await getCandidatesForPartnership(partnershipId) : []
      if (!visible.some((item) => item.candidate_id === candidate.candidate_id)) {
        return res.status(403).json({ success: false, error: 'You do not have access to this candidate' })
      }
    }

    if (!candidate.passport_image) {
      return res.status(404).json({ success: false, error: 'Passport image not found' })
    }
    const filePath = path.join(passportsDir, path.basename(candidate.passport_image))
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, error: 'Passport image not found' })
    }
    res.setHeader('Cache-Control', 'private, no-store')
    res.sendFile(filePath, (err) => {
      if (err && !res.headersSent) {
        res.status(500).json({ success: false, error: 'Failed to send passport image' })
      }
    })
  } catch (error) {
    console.error('Error fetching passport image:', error)
    res.status(500).json({ success: false, error: 'Failed to fetch passport image' })
  }
})

export default router
