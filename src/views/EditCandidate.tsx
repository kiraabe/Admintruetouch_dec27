import { useEffect, useRef, useState } from 'react'
import { useParams, useNavigate } from 'react-router'
import Cookies from 'js-cookie'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import CandidateCvButtons from '@/components/shared/CandidateCvButtons'
import Card from '@/components/ui/Card'
import Dialog from '@/components/ui/Dialog'
import { notify } from '@/utils/notification'
import { getCandidateProfilePictureUrl, getCandidateCVUrl } from '@/utils/imageUrl'

interface Candidate {
  id: number
  candidate_id: string
  name: string
  passport_number: string | null
  passport_issue_date: string | null
  passport_expiry_date: string | null
  passport_image: string | null
  phone_number: string | null
  gender: string | null
  age: number | null
  date_of_birth: string | null
  nationality: string | null
  religion: string | null
  marital_status: string | null
  number_of_children: number | null
  job_category: string | null
  skill_level: string | null
  education_level: string | null
  language_skills: string | null
  country: string | null
  preferred_work_country: string | null
  city: string | null
  current_location: string | null
  medical_status: string | null
  weight: string | null
  height: string | null
  monthly_salary: string | null
  monthly_salary_currency: string | null
  contracted_person_name: string | null
  contracted_person_title: string | null
  contracted_person_address: string | null
  contracted_person_phone: string | null
  experience: string | null
  experience_entries: { country: string; years: number }[] | null
  status: string | null
  profile_picture: string | null
  intro_video: string | null
  created_at: Date
  updated_at: Date
}

const JOB_CATEGORIES = [
  'Housekeepers',
  'Cleaners',
  'Nannies and caregivers',
  'Drivers',
  'Warehouse staff',
  'Retail store employees',
  'Waiters/waitresses',
  'Laundry services',
  '5-star hotel security',
  'Kitchen helpers',
  'Construction workers',
  'Laborers',
  'Electricians',
]

const SKILLS_BY_CATEGORY: Record<string, string[]> = {
  'Housekeepers': ['Cleaning', 'Laundry', 'Dishwashing', 'Organization', 'Time Management', 'Customer Service'],
  'Cleaners': ['Floor Cleaning', 'Sanitization', 'Equipment Operation', 'Chemical Knowledge', 'Safety Procedures', 'Attention to Detail'],
  'Nannies and caregivers': ['Childcare', 'First Aid/CPR', 'Meal Preparation', 'Educational Support', 'Patience', 'Safety Awareness'],
  'Drivers': ['Defensive Driving', 'GPS Navigation', 'Vehicle Maintenance', 'Road Safety', 'Time Management', 'Customer Service'],
  'Warehouse staff': ['Inventory Management', 'Forklift Operation', 'Organization', 'Physical Stamina', 'Safety Compliance', 'Attention to Detail'],
  'Retail store employees': ['Customer Service', 'Cash Handling', 'Product Knowledge', 'Sales Skills', 'Visual Merchandising', 'Communication'],
  'Waiters/waitresses': ['Customer Service', 'Food Service', 'Communication', 'Multitasking', 'Problem Solving', 'Professionalism'],
  'Laundry services': ['Stain Removal', 'Ironing', 'Fabric Care', 'Equipment Operation', 'Quality Control', 'Time Management'],
  '5-star hotel security': ['Security Protocols', 'Customer Service', 'Conflict Resolution', 'First Aid', 'Surveillance', 'Physical Fitness'],
  'Kitchen helpers': ['Food Preparation', 'Kitchen Safety', 'Sanitation', 'Organization', 'Teamwork', 'Efficiency'],
  'Construction workers': ['Safety Procedures', 'Equipment Handling', 'Teamwork', 'Physical Strength', 'Technical Knowledge', 'Problem Solving'],
  'Laborers': ['Physical Stamina', 'Safety Awareness', 'Teamwork', 'Equipment Operation', 'Organization', 'Attention to Detail'],
  'Electricians': ['Electrical Wiring', 'Maintenance', 'Circuit Installation', 'Troubleshooting', 'Safety Procedures', 'Equipment Handling'],
}

const EDUCATION_LEVELS = ['Primary', 'Secondary', 'Diploma', 'Bachelor', 'Master', 'PhD']
const GENDERS = ['Male', 'Female', 'Other']
const MARITAL_STATUS = ['Single', 'Married', 'Divorced', 'Widowed']
const RELIGIONS = ['Christian', 'Muslim', 'Hinduism', 'Buddhism', 'Judaism', 'Sikhism', 'Atheism', 'Agnosticism', 'Other']
const COMMON_LANGUAGES = ['English', 'Amharic', 'Afaan Oromo', 'Arabic', 'French', 'Somali', 'Afar', 'Sidama', 'Wolaytta', 'Gurage', 'Hadiyya', 'Gamo', 'Kafa', 'Kambata', 'Gedeo', 'Bench', 'Tigrinya', 'Swahili', 'Turkish', 'Spanish', 'German', 'Italian', 'Chinese', 'Hindi', 'Urdu', 'Russian', 'Portuguese', 'Japanese', 'Korean', 'Dutch', 'Greek', 'Hebrew', 'Persian', 'Bengali', 'Tamil', 'Punjabi', 'Malay', 'Thai', 'Vietnamese']
const COUNTRIES = ['India', 'Philippines', 'Indonesia', 'Vietnam', 'Thailand', 'Malaysia', 'Singapore', 'Sri Lanka', 'Bangladesh', 'Myanmar', 'Ethiopia']
const MEDICAL_STATUS = ['Fit', 'Fit with restrictions', 'Unfit', 'Under review', 'Not assessed']

const PASSPORT_NUMBER_REGEX = /^[A-Z0-9]{1,9}$/
const PASSPORT_NUMBER_ERROR = 'Invalid passport number. Use 1-9 letters or digits'
const PASSPORT_TYPES = ['image/jpeg', 'image/png']
const PASSPORT_MAX_SIZE = 10 * 1024 * 1024
const INTRO_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime']
const INTRO_VIDEO_MAX_SIZE = 20 * 1024 * 1024
const SALARY_CURRENCIES = [
  { code: 'SAR', label: '🇸🇦 SAR' },
  { code: 'AED', label: '🇦🇪 AED' },
  { code: 'QAR', label: '🇶🇦 QAR' },
  { code: 'OMR', label: '🇴🇲 OMR' },
  { code: 'KWD', label: '🇰🇼 KWD' },
  { code: 'BHD', label: '🇧🇭 BHD' },
  { code: 'JOD', label: '🇯🇴 JOD' },
  { code: 'EGP', label: '🇪🇬 EGP' },
  { code: 'IQD', label: '🇮🇶 IQD' },
  { code: 'LBP', label: '🇱🇧 LBP' },
  { code: 'SYP', label: '🇸🇾 SYP' },
  { code: 'YER', label: '🇾🇪 YER' },
  { code: 'ILS', label: '🇵🇸 ILS' },
  { code: 'MAD', label: '🇲🇦 MAD' },
  { code: 'DZD', label: '🇩🇿 DZD' },
  { code: 'TND', label: '🇹🇳 TND' },
  { code: 'LYD', label: '🇱🇾 LYD' },
  { code: 'SDG', label: '🇸🇩 SDG' },
  { code: 'MRU', label: '🇲🇷 MRU' },
  { code: 'SOS', label: '🇸🇴 SOS' },
  { code: 'KMF', label: '🇰🇲 KMF' },
  { code: 'ETB', label: '🇪🇹 ETB' },
  { code: 'USD', label: '🇺🇸 USD' },
  { code: 'GBP', label: '🇬🇧 GBP' },
  { code: 'EUR', label: '🇪🇺 EUR' },
]

type ExperienceEntryForm = { country: string; years: string }

const UNCERTAIN_FIELD_CLASS = 'border-amber-500 bg-amber-50 dark:bg-amber-900/20'
const PASSPORT_SCAN_FIELDS = ['name', 'passport_number', 'gender', 'date_of_birth', 'nationality', 'passport_issue_date', 'passport_expiry_date'] as const
type PassportScanFieldName = (typeof PASSPORT_SCAN_FIELDS)[number]
const PASSPORT_SCAN_LABELS: Record<PassportScanFieldName, string> = {
  name: 'Name',
  passport_number: 'Passport Number',
  gender: 'Gender',
  date_of_birth: 'Date of Birth',
  nationality: 'Nationality',
  passport_issue_date: 'Passport Issue Date',
  passport_expiry_date: 'Passport Expiry Date',
}
interface PassportScanField {
  value: string | null
  verified: boolean
  reason?: string
}
type PassportScanResult = Record<PassportScanFieldName, PassportScanField>

const getAuthToken = () => Cookies.get('token') || localStorage.getItem('token')

const readFileAsDataUrl = (file: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onloadend = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })

// Generous, because a 20MB intro video takes minutes on a slow connection.
const SAVE_TIMEOUT_MS = 5 * 60 * 1000

async function saveCandidate(url: string, method: 'POST' | 'PUT', body: FormData, fallbackError: string) {
  try {
    const response = await fetch(url, {
      method,
      headers: { Authorization: `Bearer ${getAuthToken()}` },
      body,
      signal: AbortSignal.timeout(SAVE_TIMEOUT_MS),
    })
    // A proxy or crashed server can answer with HTML instead of JSON
    const data = await response.json().catch(() => ({}))
    if (response.status === 401) throw new Error('Your session has expired. Please sign in again.')
    if (!response.ok) throw new Error(data.error || `${fallbackError} (error ${response.status})`)
    return data
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      throw new Error('The server took too long to answer. Check the candidate list before trying again.')
    }
    throw error
  }
}

// Large phone photos are slow to upload. The stored photo is resized before sending.
const shrinkImage = async (file: File, maxSide: number): Promise<File> => {
  try {
    const bitmap = await createImageBitmap(file)
    const scale = maxSide / Math.max(bitmap.width, bitmap.height)
    if (scale >= 1) return file
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    const context = canvas.getContext('2d')!
    // JPEG has no transparency, so transparent areas would otherwise turn black
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9))
    return blob ? new File([blob], 'image.jpg', { type: 'image/jpeg' }) : file
  } catch {
    return file
  }
}

const EditCandidate = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const isNewCandidate = id === 'new'
  const [candidate, setCandidate] = useState<Candidate | null>(null)
  const [loading, setLoading] = useState(!isNewCandidate)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [profilePicturePreview, setProfilePicturePreview] = useState('')
  const [profilePicture, setProfilePicture] = useState<File | null>(null)
  const [introVideoFile, setIntroVideoFile] = useState<File | null>(null)
  const [introVideoPreview, setIntroVideoPreview] = useState('')
  const [showIntroVideo, setShowIntroVideo] = useState(false)
  const [introVideoError, setIntroVideoError] = useState(false)
  const [saving, setSaving] = useState(false)
  const savingRef = useRef(false)
  const [filteredLocations, setFilteredLocations] = useState<string[]>([])
  const [locationSuggestions, setLocationSuggestions] = useState<Array<{ display_name: string; place_id: number }>>([])
  const [showLocationSuggestions, setShowLocationSuggestions] = useState(false)
  const [nationalitySuggestions, setNationalitySuggestions] = useState<string[]>([])
  const [showNationalitySuggestions, setShowNationalitySuggestions] = useState(false)
  const locationSearchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)
  const locationSearchRequestId = useRef(0)
  const [languageSuggestions, setLanguageSuggestions] = useState<string[]>([])
  const [showLanguageSuggestions, setShowLanguageSuggestions] = useState(false)
  const [selectedSkills, setSelectedSkills] = useState<string[]>([])
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>([])
  const [languageSearchInput, setLanguageSearchInput] = useState('')
  const [passportFile, setPassportFile] = useState<File | null>(null)
  const [passportPreview, setPassportPreview] = useState('')
  const [passportRemoved, setPassportRemoved] = useState(false)
  const [passportStorageError, setPassportStorageError] = useState('')
  const [scanningPassport, setScanningPassport] = useState(false)
  const [passportScanError, setPassportScanError] = useState('')
  const [uncertainFields, setUncertainFields] = useState<Record<string, string>>({})
  const passportEditedFields = useRef(new Set<string>())
  const passportScanRequest = useRef(0)

  useEffect(() => {
    if (!introVideoFile) {
      setIntroVideoPreview('')
      return
    }
    const url = URL.createObjectURL(introVideoFile)
    setIntroVideoPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [introVideoFile])

  const [formData, setFormData] = useState({
    name: '',
    passport_number: '',
    passport_issue_date: '',
    passport_expiry_date: '',
    phone_number: '',
    gender: '',
    date_of_birth: '',
    nationality: '',
    religion: '',
    marital_status: '',
    number_of_children: '',
    job_category: '',
    skill_level: '',
    education_level: '',
    country: '',
    preferred_work_country: '',
    city: '',
    current_location: '',
    medical_status: '',
    weight: '',
    height: '',
    monthly_salary: '',
    monthly_salary_currency: 'ETB',
    contracted_person_name: '',
    contracted_person_title: '',
    contracted_person_address: '',
    contracted_person_phone: '',
    experience: '',
  })
  const [experienceEntries, setExperienceEntries] = useState<ExperienceEntryForm[]>([])

  const formDataRef = useRef(formData)
  useEffect(() => {
    formDataRef.current = formData
  }, [formData])

  useEffect(() => {
    if (!isNewCandidate) {
      fetchCandidate()
    }
  }, [id])

  const fetchCandidate = async () => {
    try {
      setLoading(true)
      const response = await fetch(`/api/candidates/${id}`)
      if (!response.ok) {
        throw new Error(`Failed to fetch candidate`)
      }
      const data = await response.json()
      if (data.success && data.data) {
        const cand = data.data
        setCandidate(cand)

        let formattedDateOfBirth = ''
        if (cand.date_of_birth) {
          const dateObj = new Date(cand.date_of_birth)
          formattedDateOfBirth = dateObj.toISOString().split('T')[0]
        }

        const formattedPassportIssue = cand.passport_issue_date
          ? new Date(cand.passport_issue_date).toISOString().split('T')[0]
          : ''
        const formattedPassportExpiry = cand.passport_expiry_date
          ? new Date(cand.passport_expiry_date).toISOString().split('T')[0]
          : ''

        setFormData({
          name: cand.name || '',
          passport_number: cand.passport_number || '',
          passport_issue_date: formattedPassportIssue,
          passport_expiry_date: formattedPassportExpiry,
          phone_number: cand.phone_number || '',
          gender: cand.gender || '',
          date_of_birth: formattedDateOfBirth,
          nationality: cand.nationality || '',
          religion: cand.religion || '',
          marital_status: cand.marital_status || '',
          number_of_children: String(cand.number_of_children ?? ''),
          job_category: cand.job_category || '',
          skill_level: cand.skill_level || '',
          education_level: cand.education_level || '',
          country: cand.country || '',
          preferred_work_country: cand.preferred_work_country || '',
          city: cand.city || '',
          current_location: cand.current_location || '',
          medical_status: cand.medical_status || '',
          weight: cand.weight ?? '',
          height: cand.height ?? '',
          monthly_salary: cand.monthly_salary ?? '',
          monthly_salary_currency: cand.monthly_salary_currency || 'ETB',
          contracted_person_name: cand.contracted_person_name || '',
          contracted_person_title: cand.contracted_person_title || '',
          contracted_person_address: cand.contracted_person_address || '',
          contracted_person_phone: cand.contracted_person_phone || '',
          experience: cand.experience || '',
        })
        setExperienceEntries(
          (cand.experience_entries ?? []).map((entry: { country: string; years: number }) => ({
            country: entry.country,
            years: String(entry.years),
          })),
        )

        if (cand.skill_level) {
          // Parse skill_level (may contain JSON-escaped or corrupted data)
          let skillText = cand.skill_level
          let maxDepth = 10
          while (maxDepth-- > 0) {
            try {
              const parsed = JSON.parse(skillText)
              if (typeof parsed === 'string') {
                skillText = parsed
              } else if (Array.isArray(parsed)) {
                skillText = parsed.flat().filter(Boolean).join(', ')
                break
              } else {
                break
              }
            } catch {
              break
            }
          }

          // Clean up any remaining JSON syntax
          if (skillText.includes('\\')) {
            skillText = skillText
              .replace(/\\\\/g, '\\')
              .replace(/\\"/g, '"')
              .replace(/\\\//g, '/')
          }
          skillText = skillText
            .replace(/[{}\[\]":\\]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()

          // Split and deduplicate
          const allSkills = skillText
            .split(',')
            .map((s: string) => s.trim())
            .filter(s => s.length > 0)

          const uniqueSkills = Array.from(new Set(allSkills))

          // Only keep skills that exist in the current job category
          const jobCategory = cand.job_category
          if (jobCategory && SKILLS_BY_CATEGORY[jobCategory]) {
            const validSkills = uniqueSkills.filter(skill =>
              SKILLS_BY_CATEGORY[jobCategory].includes(skill)
            )
            setSelectedSkills(validSkills)
          } else {
            setSelectedSkills(uniqueSkills)
          }
        }

        if (cand.language_skills) {
          const languages = cand.language_skills.split(',').map((l: string) => l.trim())
          setSelectedLanguages(languages)
        }

        if (cand.country) {
          const countryCities: Record<string, string[]> = {
            'India': ['Mumbai', 'Delhi', 'Bangalore', 'Hyderabad', 'Chennai', 'Pune'],
            'Philippines': ['Manila', 'Cebu', 'Davao', 'Quezon City', 'Makati'],
            'Indonesia': ['Jakarta', 'Surabaya', 'Bandung', 'Medan', 'Semarang'],
            'Vietnam': ['Ho Chi Minh City', 'Hanoi', 'Da Nang', 'Hai Phong', 'Can Tho'],
            'Thailand': ['Bangkok', 'Chiang Mai', 'Phuket', 'Pattaya', 'Chon Buri'],
            'Malaysia': ['Kuala Lumpur', 'Penang', 'Johor Bahru', 'Ipoh', 'Klang'],
            'Singapore': ['Singapore'],
            'Sri Lanka': ['Colombo', 'Kandy', 'Galle', 'Jaffna', 'Matara'],
            'Bangladesh': ['Dhaka', 'Chittagong', 'Khulna', 'Rajshahi', 'Sylhet'],
            'Myanmar': ['Yangon', 'Mandalay', 'Naypyidaw', 'Bagan', 'Tachileik'],
            'Ethiopia': ['Addis Ababa', 'Dire Dawa', 'Adama (Nazret)', 'Hawassa', 'Bahir Dar', 'Mekelle', 'Gondar', 'Jimma', 'Dessie', 'Bishoftu (Debre Zeit)', 'Harar', 'Shashamane', 'Arba Minch', 'Nekemte', 'Wolaita Sodo', 'Dilla', 'Jijiga', 'Assosa', 'Gambela', 'Semera', 'Debre Markos', 'Kombolcha', 'Hosaena', 'Debre Birhan', 'Bonga'],
          }
          setFilteredLocations(countryCities[cand.country] || [])
        }

        if (cand.profile_picture) {
          setProfilePicturePreview(getCandidateProfilePictureUrl(cand.candidate_id, cand.profile_picture))
        }

        if (cand.passport_image) {
          loadStoredPassport(cand.candidate_id)
        }

      } else {
        notify.error('Error', 'Candidate not found')
        navigate('/candidates')
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Failed to fetch candidate'
      console.error('Error fetching candidate:', error)
      notify.error('Error', errorMsg)
      navigate('/candidates')
    } finally {
      setLoading(false)
    }
  }

  const handleNationalitySearch = (value: string) => {
    handleFieldChange('nationality', value)
    const suggestions = value.trim()
      ? COUNTRIES.filter((country) => country.toLowerCase().includes(value.toLowerCase()))
      : COUNTRIES
    setNationalitySuggestions(suggestions)
    setShowNationalitySuggestions(suggestions.length > 0)
  }

  const searchLocations = (query: string) => {
    const requestId = ++locationSearchRequestId.current
    if (locationSearchTimeout.current) clearTimeout(locationSearchTimeout.current)

    if (query.trim().length < 3) {
      setLocationSuggestions([])
      setShowLocationSuggestions(false)
      return
    }

    locationSearchTimeout.current = setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/location-search?q=${encodeURIComponent(query.trim())}`,
          { headers: { Accept: 'application/json' } },
        )
        if (requestId !== locationSearchRequestId.current) return
        if (!response.ok) {
          setLocationSuggestions([])
          setShowLocationSuggestions(false)
          return
        }
        const results = await response.json()
        if (requestId !== locationSearchRequestId.current) return
        setLocationSuggestions(results)
        setShowLocationSuggestions(results.length > 0)
      } catch {
        if (requestId !== locationSearchRequestId.current) return
        setLocationSuggestions([])
        setShowLocationSuggestions(false)
      }
    }, 350)
  }

  useEffect(() => {
    return () => {
      if (locationSearchTimeout.current) clearTimeout(locationSearchTimeout.current)
      locationSearchRequestId.current += 1
    }
  }, [])

  const validateName = (name: string): string => {
    if (!name || name.trim().length === 0) return 'Candidate name is required'
    return ''
  }

  const validatePhone = (phone: string): string => {
    if (!phone) return 'Phone number is required'
    const phoneRegex = /^[\d\s\-\+\(\)]+$/
    if (!phoneRegex.test(phone)) return 'Phone number contains invalid characters'
    const digitsOnly = phone.replace(/\D/g, '')
    if (digitsOnly.length < 7) return 'Phone number must be at least 7 digits'
    if (digitsOnly.length > 15) return 'Phone number must not exceed 15 digits'
    return ''
  }

  const validateDateOfBirth = (dob: string): string => {
    if (!dob) return 'Date of birth is required'
    const birthDate = new Date(dob)
    const today = new Date()
    let age = today.getFullYear() - birthDate.getFullYear()
    const monthDiff = today.getMonth() - birthDate.getMonth()
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--
    }
    if (age < 18) return 'Must be 18 years or older'
    return ''
  }

  const uncertainInputClass = (field: string) => (uncertainFields[field] ? UNCERTAIN_FIELD_CLASS : '')

  const markFieldEdited = (field: string) => {
    passportEditedFields.current.add(field)
    setUncertainFields((prev) => {
      if (!(field in prev)) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  const loadStoredPassport = async (candidateId: string) => {
    try {
      const response = await fetch(`/api/candidates/${candidateId}/passport`, {
        headers: { Authorization: `Bearer ${getAuthToken()}` },
      })
      if (response.status === 404) {
        setPassportRemoved(true)
        setPassportStorageError('The stored passport image is unavailable. Upload a replacement before saving if one is needed.')
        return
      }
      if (!response.ok) throw new Error(`Failed to load passport image (error ${response.status})`)
      setPassportPreview(await readFileAsDataUrl(await response.blob()))
    } catch (error) {
      console.error('Error loading passport image:', error)
      notify.error('Error', error instanceof Error ? error.message : 'Could not load the stored passport image')
    }
  }

  // Large phone photos are slow to upload and scan. The stored image keeps its original size.
  const shrinkForScan = async (file: File): Promise<Blob> => {
    try {
      const bitmap = await createImageBitmap(file)
      const scale = 2000 / Math.max(bitmap.width, bitmap.height)
      if (scale >= 1) return file
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(bitmap.width * scale)
      canvas.height = Math.round(bitmap.height * scale)
      canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9))
      return blob ? new File([blob], 'passport.jpg', { type: 'image/jpeg' }) : file
    } catch {
      return file
    }
  }

  const scanPassport = async (file: File) => {
    const requestId = ++passportScanRequest.current
    setScanningPassport(true)
    setPassportScanError('')
    try {
      const body = new FormData()
      body.append('passport', await shrinkForScan(file))
      const response = await fetch('/api/candidates/passport/scan', {
        method: 'POST',
        headers: { Authorization: `Bearer ${getAuthToken()}` },
        body,
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error || 'Could not read the passport')
      if (requestId === passportScanRequest.current) applyPassportScan(data.data)
    } catch (error) {
      if (requestId === passportScanRequest.current) {
        const message = error instanceof Error ? error.message : 'Could not read the passport'
        setPassportScanError(`${message}. Enter the details manually.`)
      }
    } finally {
      if (requestId === passportScanRequest.current) setScanningPassport(false)
    }
  }

  const applyPassportScan = (scan: PassportScanResult) => {
    const current = formDataRef.current
    const conflicts = PASSPORT_SCAN_FIELDS.filter(
      (field) =>
        scan[field].value !== null &&
        passportEditedFields.current.has(field) &&
        current[field] !== '' &&
        current[field] !== scan[field].value,
    )
    const overwriteEdited =
      conflicts.length === 0 ||
      window.confirm(
        `You edited ${conflicts.map((field) => PASSPORT_SCAN_LABELS[field]).join(', ')}. Replace ${conflicts.length > 1 ? 'these values' : 'this value'} with the ones read from the passport?`,
      )

    const updates: Partial<typeof formData> = {}
    const nextUncertain: Record<string, string> = {}
    for (const field of PASSPORT_SCAN_FIELDS) {
      const { value, verified, reason } = scan[field]
      if (value !== null && (overwriteEdited || !conflicts.includes(field))) {
        updates[field] = value
        passportEditedFields.current.delete(field)
      }
      if (!verified) {
        nextUncertain[field] = reason || 'Could not be read confidently. Check against the passport.'
      }
    }

    const scannedErrors: Record<string, string> = {}
    if (updates.name !== undefined) scannedErrors.name = validateName(updates.name)
    if (updates.date_of_birth !== undefined) scannedErrors.date_of_birth = validateDateOfBirth(updates.date_of_birth)
    if (updates.passport_number !== undefined) {
      scannedErrors.passport_number = PASSPORT_NUMBER_REGEX.test(updates.passport_number) ? '' : PASSPORT_NUMBER_ERROR
    }

    setFormData((prev) => ({ ...prev, ...updates }))
    setFieldErrors((prev) => ({ ...prev, ...scannedErrors }))
    setUncertainFields(nextUncertain)
  }

  const handlePassportSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!PASSPORT_TYPES.includes(file.type)) {
      notify.error('Invalid File', 'Passport must be a JPG or PNG image')
      return
    }
    if (file.size > PASSPORT_MAX_SIZE) {
      notify.error('Invalid File', 'Passport image must be less than 10MB')
      return
    }
    setPassportFile(file)
    setPassportRemoved(false)
    setPassportStorageError('')
    setFieldErrors((prev) => ({ ...prev, passport: '' }))
    readFileAsDataUrl(file)
      .then(setPassportPreview)
      .catch(() => notify.error('Invalid File', 'Could not read the passport image'))
    await scanPassport(file)
  }

  const handleRemovePassport = () => {
    passportScanRequest.current += 1
    setScanningPassport(false)
    setPassportFile(null)
    setPassportPreview('')
    setPassportScanError('')
    setPassportStorageError('')
    setPassportRemoved(!isNewCandidate && Boolean(candidate?.passport_image))
  }

  const handleFieldChange = (field: string, value: string) => {
    markFieldEdited(field)
    setFormData({ ...formData, [field]: value })

    let error = ''
    if (field === 'name') error = validateName(value)
    else if (field === 'phone_number') error = validatePhone(value)
    else if (field === 'date_of_birth') error = validateDateOfBirth(value)

    setFieldErrors({
      ...fieldErrors,
      [field]: error,
    })
  }

  const handleLanguageSearch = (value: string) => {
    setLanguageSearchInput(value)

    if (value.trim().length > 0) {
      const suggestions = COMMON_LANGUAGES.filter(lang =>
        lang.toLowerCase().includes(value.toLowerCase()) && !selectedLanguages.includes(lang)
      )
      setLanguageSuggestions(suggestions)
      setShowLanguageSuggestions(true)
    } else {
      setLanguageSuggestions([])
      setShowLanguageSuggestions(false)
    }
  }

  const selectLanguage = (language: string) => {
    if (!selectedLanguages.includes(language)) {
      setSelectedLanguages([...selectedLanguages, language])
      setLanguageSearchInput('')
      setLanguageSuggestions([])
      setShowLanguageSuggestions(false)
    }
  }

  const removeLanguage = (language: string) => {
    setSelectedLanguages(selectedLanguages.filter(l => l !== language))
  }

  const handleJobCategoryChange = (category: string) => {
    setFormData({ ...formData, job_category: category })
    setSelectedSkills([])
  }

  const toggleSkill = (skill: string) => {
    setSelectedSkills(prev => {
      if (prev.includes(skill)) {
        return prev.filter(s => s !== skill)
      } else {
        return [...prev, skill]
      }
    })
  }

  const handleProfilePictureChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        notify.error('Invalid File', 'Profile picture must be less than 5MB')
        return
      }
      if (!file.type.startsWith('image/')) {
        notify.error('Invalid File', 'Please select a valid image file')
        return
      }
      setProfilePicture(file)
      const reader = new FileReader()
      reader.onloadend = () => {
        setProfilePicturePreview(reader.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  const handleIntroVideoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!INTRO_VIDEO_TYPES.includes(file.type)) {
      notify.error('Invalid File', 'Intro video must be an MP4, WebM, or MOV file')
      return
    }
    if (file.size > INTRO_VIDEO_MAX_SIZE) {
      notify.error('Invalid File', 'Intro video must be 20MB or less')
      return
    }
    setIntroVideoFile(file)
    setIntroVideoError(false)
  }

  const handleExperienceChange = (value: string) => {
    markFieldEdited('experience')
    setFormData({ ...formData, experience: value })
    setExperienceEntries(
      value === 'With experience' ? (experienceEntries.length > 0 ? experienceEntries : [{ country: '', years: '' }]) : [],
    )
    setFieldErrors({ ...fieldErrors, experience_entries: '' })
  }

  const updateExperienceEntry = (index: number, field: keyof ExperienceEntryForm, value: string) => {
    setExperienceEntries(experienceEntries.map((entry, i) => (i === index ? { ...entry, [field]: value } : entry)))
  }

  const handleCountryChange = (value: string) => {
    setFormData({ ...formData, country: value, city: '' })
    const countryCities: Record<string, string[]> = {
      'India': ['Mumbai', 'Delhi', 'Bangalore', 'Hyderabad', 'Chennai', 'Pune'],
      'Philippines': ['Manila', 'Cebu', 'Davao', 'Quezon City', 'Makati'],
      'Indonesia': ['Jakarta', 'Surabaya', 'Bandung', 'Medan', 'Semarang'],
      'Vietnam': ['Ho Chi Minh City', 'Hanoi', 'Da Nang', 'Hai Phong', 'Can Tho'],
      'Thailand': ['Bangkok', 'Chiang Mai', 'Phuket', 'Pattaya', 'Chon Buri'],
      'Malaysia': ['Kuala Lumpur', 'Penang', 'Johor Bahru', 'Ipoh', 'Klang'],
      'Singapore': ['Singapore'],
      'Sri Lanka': ['Colombo', 'Kandy', 'Galle', 'Jaffna', 'Matara'],
      'Bangladesh': ['Dhaka', 'Chittagong', 'Khulna', 'Rajshahi', 'Sylhet'],
      'Myanmar': ['Yangon', 'Mandalay', 'Naypyidaw', 'Bagan', 'Tachileik'],
      'Ethiopia': ['Addis Ababa', 'Dire Dawa', 'Adama (Nazret)', 'Hawassa', 'Bahir Dar', 'Mekelle', 'Gondar', 'Jimma', 'Dessie', 'Bishoftu (Debre Zeit)', 'Harar', 'Shashamane', 'Arba Minch', 'Nekemte', 'Wolaita Sodo', 'Dilla', 'Jijiga', 'Assosa', 'Gambela', 'Semera', 'Debre Markos', 'Kombolcha', 'Hosaena', 'Debre Birhan', 'Bonga'],
    }
    setFilteredLocations(countryCities[value] || [])
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (savingRef.current) return
    if (scanningPassport) {
      notify.error('Please wait', 'The passport is still being read')
      return
    }
    const newErrors: Record<string, string> = {}

    newErrors.name = validateName(formData.name)
    newErrors.phone_number = validatePhone(formData.phone_number)

    if (!formData.passport_number) {
      newErrors.passport_number = 'Passport number is required'
    } else if (!PASSPORT_NUMBER_REGEX.test(formData.passport_number)) {
      newErrors.passport_number = PASSPORT_NUMBER_ERROR
    }

    if (isNewCandidate && !passportFile) {
      newErrors.passport = 'Passport image is required'
    }

    if (!formData.gender) {
      newErrors.gender = 'Gender is required'
    }

    newErrors.date_of_birth = validateDateOfBirth(formData.date_of_birth)

    if (!formData.nationality) {
      newErrors.nationality = 'Nationality is required'
    }

    if (!formData.religion) {
      newErrors.religion = 'Religion is required'
    }

    if (!formData.marital_status) {
      newErrors.marital_status = 'Marital status is required'
    }

    if (formData.number_of_children && !/^\d{1,2}$/.test(formData.number_of_children)) {
      newErrors.number_of_children = 'Number of children must be a whole number from 0 to 99'
    }

    if (!formData.job_category) {
      newErrors.job_category = 'Job category is required'
    }

    if (!formData.education_level) {
      newErrors.education_level = 'Education level is required'
    }

    if (!formData.medical_status) {
      newErrors.medical_status = 'Medical status is required'
    }

    if (selectedLanguages.length === 0) {
      newErrors.language_skills = 'At least one language is required'
    }

    if (!formData.country) {
      newErrors.country = 'Country is required'
    }

    if (!formData.city) {
      newErrors.city = 'City is required'
    }

    if (!formData.current_location) {
      newErrors.current_location = 'Current location is required'
    }

    if (formData.weight && !(Number(formData.weight) > 0)) {
      newErrors.weight = 'Weight must be a positive number'
    }

    if (formData.height && !(Number(formData.height) > 0)) {
      newErrors.height = 'Height must be a positive number'
    }

    if (formData.monthly_salary && !(Number(formData.monthly_salary) >= 0)) {
      newErrors.monthly_salary = 'Monthly salary must be a valid amount'
    }

    if (formData.experience === 'With experience') {
      if (experienceEntries.some((entry) => !entry.country.trim() || !/^\d+$/.test(entry.years))) {
        newErrors.experience_entries = 'Each experience needs a country and a whole number of years'
      }
    }

    if (!profilePicture && !profilePicturePreview) {
      newErrors.profile_picture = 'Profile picture is required'
    }


    setFieldErrors(newErrors)

    if (Object.values(newErrors).some((err) => err)) {
      notify.error('Validation Error', 'Please fix the errors above')
      return
    }

    try {
      const formDataToSend = new FormData()

      Object.entries(formData).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
          formDataToSend.append(key, String(value).substring(0, 255))
        }
      })

      // Sent even when blank so that clearing a saved value persists
      if (!isNewCandidate && formData.number_of_children === '') {
        formDataToSend.append('number_of_children', '')
      }

      const experienceToSend = formData.experience === 'With experience'
        ? experienceEntries.map((entry) => ({ country: entry.country.trim(), years: Number(entry.years) }))
        : []
      formDataToSend.append('experience_entries', JSON.stringify(experienceToSend))

      if (selectedSkills.length > 0) {
        formDataToSend.append('skill_level', selectedSkills.join(', '))
      }

      if (selectedLanguages.length > 0) {
        formDataToSend.append('language_skills', selectedLanguages.join(', '))
      }

      if (passportFile) {
        formDataToSend.append('passport', passportFile)
      } else if (passportRemoved) {
        formDataToSend.append('passport_removed', 'true')
      }

      // Sent with the candidate in one request, instead of a separate upload first
      savingRef.current = true
      setSaving(true)
      if (profilePicture) {
        formDataToSend.append('profilePicture', await shrinkImage(profilePicture, 1200))
      }

      if (introVideoFile) {
        formDataToSend.append('introVideo', introVideoFile)
      }

      const request = isNewCandidate
        ? saveCandidate('/api/candidates', 'POST', formDataToSend, 'Failed to create candidate')
        : saveCandidate(`/api/candidates/${candidate?.candidate_id}`, 'PUT', formDataToSend, 'Failed to update candidate')

      notify.promise(request, {
        loading: isNewCandidate ? 'Creating candidate...' : 'Updating candidate...',
        success: isNewCandidate ? 'Candidate created successfully' : 'Candidate updated successfully',
        error: (err) => `${err.message}`,
      })

      request.then(
        // Stays locked until the page changes, so a second click cannot create a duplicate
        () => setTimeout(() => navigate('/candidates'), 500),
        () => {
          savingRef.current = false
          setSaving(false)
        },
      )
    } catch (error) {
      savingRef.current = false
      setSaving(false)
      const errorMsg = error instanceof Error ? error.message : 'An unexpected error occurred'
      console.error('Error saving candidate:', error)
      notify.error('Error', errorMsg)
    }
  }

  const handleDelete = async () => {
    if (!window.confirm('Are you sure you want to delete this candidate?')) return

    notify.promise(
      fetch(`/api/candidates/${candidate?.candidate_id}`, { method: 'DELETE' }).then(async (response) => {
        const data = await response.json()
        if (!response.ok) {
          throw new Error(data.error || 'Failed to delete candidate')
        }
        setTimeout(() => navigate('/candidates'), 500)
        return data
      }),
      {
        loading: 'Deleting candidate...',
        success: 'Candidate deleted successfully',
        error: (err) => `${err.message}`,
      },
    )
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <p className="text-gray-600 dark:text-gray-400">Loading candidate...</p>
        </div>
      </div>
    )
  }

  const availableSkills = formData.job_category ? SKILLS_BY_CATEGORY[formData.job_category] || [] : []

  return (
    <main className="h-full">
      <div className="page-container relative h-full flex flex-auto flex-col px-4 sm:px-6 py-4 sm:py-6 md:px-8 pb-0 sm:pb-0 md:pb-0">
        {/* Header */}
        <div className="container mx-auto flex items-center justify-between mb-4">
          <div>
            <h3 className="font-bold text-xl">{isNewCandidate ? 'Add New Candidate' : 'Edit Candidate'}</h3>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex w-full h-full">
          <div className="form-container vertical flex flex-col w-full justify-between">
            <div className="container mx-auto">
              <div className="flex flex-col md:flex-row gap-4">
                {/* Left Column - Form Fields */}
                <div className="gap-4 flex flex-col flex-auto">
                  {/* Passport Section */}
                  <Card className="card-border">
                    <div className="card-body">
                      <h4 className="mb-6 font-semibold">{isNewCandidate ? 'Passport *' : 'Passport'}</h4>
                      <div className="bg-gray-100 dark:bg-gray-700 rounded-lg text-center p-4">
                        {passportPreview ? (
                          <img
                            src={passportPreview}
                            alt="Passport preview"
                            className="mx-auto max-h-72 w-full object-contain rounded bg-white"
                          />
                        ) : (
                          <div className="flex h-40 items-center justify-center rounded border-2 border-dashed border-gray-300 dark:border-gray-500 text-sm text-gray-500 dark:text-gray-400">
                            No passport uploaded
                          </div>
                        )}
                        {scanningPassport && (
                          <p className="mt-4 text-sm text-gray-700 dark:text-gray-300" role="status">
                            Reading passport...
                          </p>
                        )}
                        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                          <input
                            type="file"
                            accept="image/jpeg,image/png"
                            onChange={handlePassportSelect}
                            className="hidden"
                            id="passportInput"
                          />
                          <Button
                            type="button"
                            loading={scanningPassport}
                            onClick={() => document.getElementById('passportInput')?.click()}
                          >
                            {passportPreview ? 'Replace' : 'Upload Passport'}
                          </Button>
                          {passportPreview && (
                            <Button
                              type="button"
                              disabled={scanningPassport}
                              onClick={handleRemovePassport}
                              className="bg-transparent border border-red-500 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/10"
                            >
                              Remove
                            </Button>
                          )}
                        </div>
                        <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">JPG or PNG, up to 10MB</p>
                        {passportScanError && (
                          <p className="text-red-600 dark:text-red-400 text-xs mt-2">{passportScanError}</p>
                        )}
                        {passportStorageError && (
                          <p className="text-amber-700 dark:text-amber-400 text-xs mt-2" role="status">
                            {passportStorageError}
                          </p>
                        )}
                        {fieldErrors.passport && (
                          <p className="text-red-600 dark:text-red-400 text-xs mt-2">{fieldErrors.passport}</p>
                        )}
                      </div>
                    </div>
                  </Card>

                  {/* Overview Section */}
                  <Card className="card-border">
                    <div className="card-body">
                      <h4 className="mb-6 font-semibold">Overview</h4>
                      <div className="grid md:grid-cols-2 gap-4">
                        <div>
                          <label className="form-label mb-2">Name *</label>
                          <Input
                            value={formData.name}
                            onChange={(e) => handleFieldChange('name', e.target.value)}
                            placeholder="Candidate Name"
                            maxLength={255}
                            className={fieldErrors.name ? 'border-red-500' : uncertainInputClass('name')}
                          />
                          {uncertainFields.name && (
                            <p className="text-amber-700 dark:text-amber-400 text-xs mt-1">{uncertainFields.name}</p>
                          )}
                          {fieldErrors.name && (
                            <p className="text-red-600 dark:text-red-400 text-xs mt-1">{fieldErrors.name}</p>
                          )}
                        </div>

                        <div>
                          <label className="form-label mb-2">Passport Number *</label>
                          <Input
                            value={formData.passport_number}
                            onChange={(e) => {
                              const value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')
                              if (value.length <= 9) {
                                handleFieldChange('passport_number', value)
                              }
                            }}
                            onBlur={() => {
                              if (formData.passport_number && !PASSPORT_NUMBER_REGEX.test(formData.passport_number)) {
                                setFieldErrors({ ...fieldErrors, passport_number: PASSPORT_NUMBER_ERROR })
                              }
                            }}
                            placeholder="Read from passport scan"
                            maxLength={9}
                            className={fieldErrors.passport_number ? 'border-red-500' : uncertainInputClass('passport_number')}
                          />
                          {uncertainFields.passport_number && (
                            <p className="text-amber-700 dark:text-amber-400 text-xs mt-1">{uncertainFields.passport_number}</p>
                          )}
                          {fieldErrors.passport_number && (
                            <p className="text-red-600 dark:text-red-400 text-xs mt-1">{fieldErrors.passport_number}</p>
                          )}
                        </div>

                        <div>
                          <label className="form-label mb-2">Gender *</label>
                          <select
                            value={formData.gender}
                            onChange={(e) => handleFieldChange('gender', e.target.value)}
                            className={`w-full px-3 py-2 border rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 h-12 ${fieldErrors.gender ? 'border-red-500' : uncertainFields.gender ? UNCERTAIN_FIELD_CLASS : 'border-gray-300 dark:border-gray-600'}`}
                          >
                            <option value="">Select gender</option>
                            {GENDERS.map((g) => (
                              <option key={g} value={g}>
                                {g}
                              </option>
                            ))}
                          </select>
                          {uncertainFields.gender && (
                            <p className="text-amber-700 dark:text-amber-400 text-xs mt-1">{uncertainFields.gender}</p>
                          )}
                          {fieldErrors.gender && (
                            <p className="text-red-600 dark:text-red-400 text-xs mt-1">{fieldErrors.gender}</p>
                          )}
                        </div>

                        <div>
                          <label className="form-label mb-2">Date of Birth *</label>
                          <Input
                            type="date"
                            value={formData.date_of_birth}
                            onChange={(e) => handleFieldChange('date_of_birth', e.target.value)}
                            className={fieldErrors.date_of_birth ? 'border-red-500' : uncertainInputClass('date_of_birth')}
                          />
                          {uncertainFields.date_of_birth && (
                            <p className="text-amber-700 dark:text-amber-400 text-xs mt-1">{uncertainFields.date_of_birth}</p>
                          )}
                          {fieldErrors.date_of_birth && (
                            <p className="text-red-600 dark:text-red-400 text-xs mt-1">{fieldErrors.date_of_birth}</p>
                          )}
                        </div>

                        <div>
                          <label className="form-label mb-2">Passport Issue Date</label>
                          <Input
                            type="date"
                            value={formData.passport_issue_date}
                            onChange={(e) => handleFieldChange('passport_issue_date', e.target.value)}
                            className={uncertainInputClass('passport_issue_date')}
                          />
                          {uncertainFields.passport_issue_date && (
                            <p className="text-amber-700 dark:text-amber-400 text-xs mt-1">{uncertainFields.passport_issue_date}</p>
                          )}
                        </div>

                        <div>
                          <label className="form-label mb-2">Passport Expiry Date</label>
                          <Input
                            type="date"
                            value={formData.passport_expiry_date}
                            onChange={(e) => handleFieldChange('passport_expiry_date', e.target.value)}
                            className={uncertainInputClass('passport_expiry_date')}
                          />
                          {uncertainFields.passport_expiry_date && (
                            <p className="text-amber-700 dark:text-amber-400 text-xs mt-1">{uncertainFields.passport_expiry_date}</p>
                          )}
                        </div>

                        <div>
                          <label className="form-label mb-2">Phone Number *</label>
                          <Input
                            type="tel"
                            value={formData.phone_number}
                            onChange={(e) => handleFieldChange('phone_number', e.target.value)}
                            placeholder="+1 (555) 123-4567"
                            className={fieldErrors.phone_number ? 'border-red-500' : ''}
                          />
                          {fieldErrors.phone_number && (
                            <p className="text-red-600 dark:text-red-400 text-xs mt-1">{fieldErrors.phone_number}</p>
                          )}
                        </div>

                        <div>
                          <label htmlFor="nationality" className="form-label mb-2">Nationality *</label>
                          <div className="relative">
                            <Input
                              id="nationality"
                              value={formData.nationality}
                              onChange={(e) => handleNationalitySearch(e.target.value)}
                              onFocus={() => {
                                setNationalitySuggestions(
                                  formData.nationality
                                    ? COUNTRIES.filter((country) => country.toLowerCase().includes(formData.nationality.toLowerCase()))
                                    : COUNTRIES,
                                )
                                setShowNationalitySuggestions(true)
                              }}
                              onBlur={() => setTimeout(() => setShowNationalitySuggestions(false), 150)}
                              placeholder="Search nationality"
                              maxLength={255}
                              autoComplete="off"
                              role="combobox"
                              aria-autocomplete="list"
                              aria-expanded={showNationalitySuggestions}
                              aria-controls="nationality-suggestions"
                              className={fieldErrors.nationality ? 'border-red-500' : uncertainInputClass('nationality')}
                            />
                            {showNationalitySuggestions && nationalitySuggestions.length > 0 && (
                              <div
                                id="nationality-suggestions"
                                role="listbox"
                                className="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-lg border border-gray-200 bg-white shadow-lg dark:border-gray-600 dark:bg-gray-700"
                              >
                                {nationalitySuggestions.map((country) => (
                                  <button
                                    key={country}
                                    type="button"
                                    role="option"
                                    className="block w-full px-4 py-3 text-left text-sm text-gray-900 hover:bg-gray-100 dark:text-gray-100 dark:hover:bg-gray-600"
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => {
                                      handleFieldChange('nationality', country)
                                      setShowNationalitySuggestions(false)
                                    }}
                                  >
                                    {country}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                          {uncertainFields.nationality && (
                            <p className="text-amber-700 dark:text-amber-400 text-xs mt-1">{uncertainFields.nationality}</p>
                          )}
                          {fieldErrors.nationality && (
                            <p className="text-red-600 dark:text-red-400 text-xs mt-1">{fieldErrors.nationality}</p>
                          )}
                        </div>

                        <div>
                          <label className="form-label mb-2">Religion *</label>
                          <select
                            value={formData.religion}
                            onChange={(e) => setFormData({ ...formData, religion: e.target.value })}
                            className={`w-full px-3 py-2 border rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 h-12 ${fieldErrors.religion ? 'border-red-500' : 'border-gray-300 dark:border-gray-600'}`}
                          >
                            <option value="">Select religion</option>
                            {RELIGIONS.map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </select>
                          {fieldErrors.religion && (
                            <p className="text-red-600 dark:text-red-400 text-xs mt-1">{fieldErrors.religion}</p>
                          )}
                        </div>

                        <div>
                          <label className="form-label mb-2">Marital Status *</label>
                          <select
                            value={formData.marital_status}
                            onChange={(e) => setFormData({ ...formData, marital_status: e.target.value })}
                            className={`w-full px-3 py-2 border rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 h-12 ${fieldErrors.marital_status ? 'border-red-500' : 'border-gray-300 dark:border-gray-600'}`}
                          >
                            <option value="">Select status</option>
                            {MARITAL_STATUS.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                          {fieldErrors.marital_status && (
                            <p className="text-red-600 dark:text-red-400 text-xs mt-1">{fieldErrors.marital_status}</p>
                          )}
                        </div>

                        <div>
                          <label htmlFor="number_of_children" className="form-label mb-2">Number of Children</label>
                          <Input
                            id="number_of_children"
                            type="number"
                            min={0}
                            max={99}
                            step={1}
                            value={formData.number_of_children}
                            onChange={(e) => setFormData({ ...formData, number_of_children: e.target.value })}
                            placeholder="0"
                            className={fieldErrors.number_of_children ? 'border-red-500' : ''}
                          />
                          {fieldErrors.number_of_children && (
                            <p className="text-red-600 dark:text-red-400 text-xs mt-1">{fieldErrors.number_of_children}</p>
                          )}
                        </div>

                        <div>
                          <label className="form-label mb-2">Job Category *</label>
                          <select
                            value={formData.job_category}
                            onChange={(e) => handleJobCategoryChange(e.target.value)}
                            className={`w-full px-3 py-2 border rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 h-12 ${fieldErrors.job_category ? 'border-red-500' : 'border-gray-300 dark:border-gray-600'}`}
                          >
                            <option value="">Select job category</option>
                            {JOB_CATEGORIES.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                          {fieldErrors.job_category && (
                            <p className="text-red-600 dark:text-red-400 text-xs mt-1">{fieldErrors.job_category}</p>
                          )}
                        </div>

                        <div>
                          <label className="form-label mb-2">Education Level *</label>
                          <select
                            value={formData.education_level}
                            onChange={(e) => setFormData({ ...formData, education_level: e.target.value })}
                            className={`w-full px-3 py-2 border rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 h-12 ${fieldErrors.education_level ? 'border-red-500' : 'border-gray-300 dark:border-gray-600'}`}
                          >
                            <option value="">Select education level</option>
                            {EDUCATION_LEVELS.map((level) => (
                              <option key={level} value={level}>
                                {level}
                              </option>
                            ))}
                          </select>
                          {fieldErrors.education_level && (
                            <p className="text-red-600 dark:text-red-400 text-xs mt-1">{fieldErrors.education_level}</p>
                          )}
                        </div>

                        <div>
                          <label className="form-label mb-2">Medical Status *</label>
                          <select
                            value={formData.medical_status}
                            onChange={(e) => setFormData({ ...formData, medical_status: e.target.value })}
                            className={`w-full px-3 py-2 border rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 h-12 ${fieldErrors.medical_status ? 'border-red-500' : 'border-gray-300 dark:border-gray-600'}`}
                          >
                            <option value="">Select medical status</option>
                            {MEDICAL_STATUS.map((status) => (
                              <option key={status} value={status}>
                                {status}
                              </option>
                            ))}
                          </select>
                          {fieldErrors.medical_status && (
                            <p className="text-red-600 dark:text-red-400 text-xs mt-1">{fieldErrors.medical_status}</p>
                          )}
                        </div>

                        <div>
                          <label className="form-label mb-2">Language Skills *</label>
                          <div className="space-y-2">
                            <div className="relative">
                              <Input
                                value={languageSearchInput}
                                onChange={(e) => handleLanguageSearch(e.target.value)}
                                placeholder="Type to search and add languages..."
                                onFocus={() => languageSearchInput && setShowLanguageSuggestions(true)}
                                onBlur={() => setTimeout(() => setShowLanguageSuggestions(false), 200)}
                                className={fieldErrors.language_skills ? 'border-red-500' : ''}
                              />
                              {showLanguageSuggestions && languageSuggestions.length > 0 && (
                                <div className="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg shadow-lg z-10 max-h-48 overflow-y-auto">
                                  {languageSuggestions.map((lang) => (
                                    <button
                                      key={lang}
                                      type="button"
                                      onClick={() => selectLanguage(lang)}
                                      className="w-full text-left px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-600 text-gray-900 dark:text-gray-100"
                                    >
                                      {lang}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                            {selectedLanguages.length > 0 && (
                              <div className="flex flex-wrap gap-2 pt-2">
                                {selectedLanguages.map((lang) => (
                                  <div key={lang} className="inline-flex items-center gap-2 px-3 py-1 bg-primary/10 border border-primary/30 rounded-full text-sm">
                                    <span>{lang}</span>
                                    <button
                                      type="button"
                                      onClick={() => removeLanguage(lang)}
                                      className="text-primary hover:text-primary/80"
                                      title="Remove language"
                                    >
                                      <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                                        <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                                      </svg>
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                          {fieldErrors.language_skills && (
                            <p className="text-red-600 dark:text-red-400 text-xs mt-1">{fieldErrors.language_skills}</p>
                          )}
                        </div>

                        <div>
                          <label className="form-label mb-2">Weight (kg)</label>
                          <Input
                            type="number"
                            min="0"
                            step="0.1"
                            value={formData.weight}
                            onChange={(e) => handleFieldChange('weight', e.target.value)}
                            placeholder="e.g. 60"
                            className={fieldErrors.weight ? 'border-red-500' : ''}
                          />
                          {fieldErrors.weight && (
                            <p className="text-red-600 dark:text-red-400 text-xs mt-1">{fieldErrors.weight}</p>
                          )}
                        </div>

                        <div>
                          <label className="form-label mb-2">Height (cm)</label>
                          <Input
                            type="number"
                            min="0"
                            step="0.1"
                            value={formData.height}
                            onChange={(e) => handleFieldChange('height', e.target.value)}
                            placeholder="e.g. 165"
                            className={fieldErrors.height ? 'border-red-500' : ''}
                          />
                          {fieldErrors.height && (
                            <p className="text-red-600 dark:text-red-400 text-xs mt-1">{fieldErrors.height}</p>
                          )}
                        </div>

                        <div>
                          <label className="form-label mb-2">Monthly Salary</label>
                          <div className="flex gap-2">
                            <select
                              value={formData.monthly_salary_currency}
                              onChange={(e) => handleFieldChange('monthly_salary_currency', e.target.value)}
                              className="w-36 px-3 py-2 border rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 h-12 border-gray-300 dark:border-gray-600"
                            >
                              {SALARY_CURRENCIES.map((currency) => (
                                <option key={currency.code} value={currency.code}>
                                  {currency.label}
                                </option>
                              ))}
                            </select>
                            <div className="flex-1">
                              <Input
                                type="number"
                                min="0"
                                step="0.01"
                                value={formData.monthly_salary}
                                onChange={(e) => handleFieldChange('monthly_salary', e.target.value)}
                                placeholder="e.g. 150"
                                className={fieldErrors.monthly_salary ? 'border-red-500' : ''}
                              />
                            </div>
                          </div>
                          {fieldErrors.monthly_salary && (
                            <p className="text-red-600 dark:text-red-400 text-xs mt-1">{fieldErrors.monthly_salary}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  </Card>

                  {/* Skills Section */}
                  {formData.job_category && availableSkills.length > 0 && (
                    <Card className="card-border">
                      <div className="card-body">
                        <h4 className="mb-6 font-semibold">Skills for {formData.job_category}</h4>
                        <div className="grid md:grid-cols-2 gap-4">
                          {availableSkills.map((skill) => (
                            <div key={skill} className="flex items-center">
                              <input
                                type="checkbox"
                                id={skill}
                                checked={selectedSkills.includes(skill)}
                                onChange={() => toggleSkill(skill)}
                                className="w-4 h-4 text-primary bg-gray-100 border-gray-300 rounded focus:ring-primary dark:focus:ring-offset-gray-800 dark:bg-gray-700 dark:border-gray-600"
                              />
                              <label htmlFor={skill} className="ml-2 text-sm text-gray-900 dark:text-gray-300">
                                {skill}
                              </label>
                            </div>
                          ))}
                        </div>
                      </div>
                    </Card>
                  )}

                  {/* Location Information Section */}
                  <Card className="card-border">
                    <div className="card-body">
                      <h4 className="mb-6 font-semibold">Location Information</h4>
                      <div className="grid md:grid-cols-2 gap-4">
                        <div>
                          <label className="form-label mb-2">Country *</label>
                          <select
                            value={formData.country}
                            onChange={(e) => handleCountryChange(e.target.value)}
                            className={`w-full px-3 py-2 border rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 h-12 ${fieldErrors.country ? 'border-red-500' : 'border-gray-300 dark:border-gray-600'}`}
                          >
                            <option value="">Select country</option>
                            {COUNTRIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                          {fieldErrors.country && (
                            <p className="text-red-600 dark:text-red-400 text-xs mt-1">{fieldErrors.country}</p>
                          )}
                        </div>

                        <div>
                          <label className="form-label mb-2">Preferred Work Country</label>
                          <Input
                            value={formData.preferred_work_country}
                            onChange={(e) => handleFieldChange('preferred_work_country', e.target.value)}
                            placeholder="Preferred Work Country"
                            maxLength={255}
                          />
                        </div>

                        <div>
                          <label className="form-label mb-2">City *</label>
                          {formData.country ? (
                            <select
                              value={formData.city}
                              onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                              className={`w-full px-3 py-2 border rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 h-12 ${fieldErrors.city ? 'border-red-500' : 'border-gray-300 dark:border-gray-600'}`}
                            >
                              <option value="">Select city</option>
                              {filteredLocations.map((city) => (
                                <option key={city} value={city}>
                                  {city}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <Input placeholder="Select country first" disabled />
                          )}
                          {fieldErrors.city && (
                            <p className="text-red-600 dark:text-red-400 text-xs mt-1">{fieldErrors.city}</p>
                          )}
                        </div>

                        <div>
                          <label htmlFor="current-location" className="form-label mb-2">Current Location *</label>
                          <div className="relative">
                            <Input
                              id="current-location"
                              value={formData.current_location}
                              onChange={(e) => {
                                handleFieldChange('current_location', e.target.value)
                                searchLocations(e.target.value)
                              }}
                              onFocus={() => locationSuggestions.length > 0 && setShowLocationSuggestions(true)}
                              onBlur={() => setTimeout(() => setShowLocationSuggestions(false), 150)}
                              placeholder="Start typing to search for a location, just like Google Maps"
                              maxLength={255}
                              autoComplete="off"
                              role="combobox"
                              aria-autocomplete="list"
                              aria-expanded={showLocationSuggestions}
                              aria-controls="location-suggestions"
                              className={fieldErrors.current_location ? 'border-red-500' : ''}
                            />
                            {showLocationSuggestions && (
                              <div
                                id="location-suggestions"
                                role="listbox"
                                className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg border border-gray-200 bg-white shadow-lg dark:border-gray-600 dark:bg-gray-700"
                              >
                                {locationSuggestions.map((suggestion) => (
                                  <button
                                    key={suggestion.place_id}
                                    type="button"
                                    role="option"
                                    className="block w-full px-4 py-3 text-left text-sm text-gray-900 hover:bg-gray-100 dark:text-gray-100 dark:hover:bg-gray-600"
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => {
                                      handleFieldChange('current_location', suggestion.display_name)
                                      setLocationSuggestions([])
                                      setShowLocationSuggestions(false)
                                    }}
                                  >
                                    {suggestion.display_name}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Start typing to search for a location.</p>
                          {fieldErrors.current_location && (
                            <p className="text-red-600 dark:text-red-400 text-xs mt-1">{fieldErrors.current_location}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  </Card>

                  {/* Experience Section */}
                  <Card className="card-border">
                    <div className="card-body">
                      <h4 className="mb-6 font-semibold">Experience</h4>
                      <div className="grid md:grid-cols-2 gap-4">
                        <div>
                          <label className="form-label mb-2">Experience</label>
                          <select
                            value={formData.experience}
                            onChange={(e) => handleExperienceChange(e.target.value)}
                            className="w-full px-3 py-2 border rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 h-12 border-gray-300 dark:border-gray-600"
                          >
                            <option value="">Select experience</option>
                            <option value="With experience">With experience</option>
                            <option value="No experience">No experience</option>
                          </select>
                        </div>

                        {formData.experience === 'With experience' && (
                          <div className="md:col-span-2 space-y-4">
                            {experienceEntries.map((entry, index) => (
                              <div key={index} className="grid md:grid-cols-[1fr_1fr_auto] gap-4 items-end">
                                <div>
                                  <label className="form-label mb-2">Country</label>
                                  <Input
                                    value={entry.country}
                                    onChange={(e) => updateExperienceEntry(index, 'country', e.target.value)}
                                    placeholder="Country of experience"
                                    maxLength={255}
                                  />
                                </div>
                                <div>
                                  <label className="form-label mb-2">Number of Years</label>
                                  <Input
                                    type="number"
                                    min="0"
                                    step="1"
                                    value={entry.years}
                                    onChange={(e) => updateExperienceEntry(index, 'years', e.target.value)}
                                    placeholder="e.g. 3"
                                  />
                                </div>
                                {experienceEntries.length > 1 && (
                                  <Button
                                    type="button"
                                    variant="plain"
                                    color="danger"
                                    onClick={() => setExperienceEntries(experienceEntries.filter((_, i) => i !== index))}
                                  >
                                    Remove
                                  </Button>
                                )}
                              </div>
                            ))}
                            {fieldErrors.experience_entries && (
                              <p className="text-red-600 dark:text-red-400 text-xs">{fieldErrors.experience_entries}</p>
                            )}
                            <Button
                              type="button"
                              variant="solid"
                              onClick={() => setExperienceEntries([...experienceEntries, { country: '', years: '' }])}
                            >
                              Add another experience
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  </Card>

                </div>

                {/* Right Column - Image & Account Settings */}
                <div className="md:w-[370px] gap-4 flex flex-col">
                  {/* Image Section */}
                  <Card className="card-border">
                    <div className="card-body">
                      <h4 className="mb-6 font-semibold">Profile Picture *</h4>
                      <div className="bg-gray-100 dark:bg-gray-700 rounded-lg text-center p-4">
                        <div className="flex items-center justify-center mb-4">
                          <div className="w-24 h-24 rounded-full overflow-hidden border-4 border-white dark:border-gray-600 bg-gray-200 dark:bg-gray-600">
                            {profilePicturePreview ? (
                              <img
                                src={profilePicturePreview}
                                alt="Profile preview"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-gray-400">
                                <svg
                                  className="w-12 h-12"
                                  fill="currentColor"
                                  viewBox="0 0 20 20"
                                  xmlns="http://www.w3.org/2000/svg"
                                >
                                  <path
                                    fillRule="evenodd"
                                    d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z"
                                    clipRule="evenodd"
                                  />
                                </svg>
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="upload">
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleProfilePictureChange}
                            className="hidden"
                            id="profilePictureInput"
                          />
                          <label htmlFor="profilePictureInput">
                            <Button
                              type="button"
                              onClick={() => document.getElementById('profilePictureInput')?.click()}
                            >
                              Upload Image
                            </Button>
                          </label>
                        </div>
                        {fieldErrors.profile_picture && (
                          <p className="text-red-600 dark:text-red-400 text-xs mt-2">{fieldErrors.profile_picture}</p>
                        )}
                      </div>
                    </div>
                  </Card>

                  {/* Intro Video Section */}
                  <Card className="card-border">
                    <div className="card-body">
                      <h4 className="mb-6 font-semibold">Intro Video</h4>
                      <div className="bg-gray-100 dark:bg-gray-700 rounded-lg text-center p-4">
                        {introVideoFile ? (
                          <div className="mb-4">
                            <p className="text-sm break-all">{introVideoFile.name}</p>
                            <button
                              type="button"
                              className="mt-2 text-sm underline"
                              onClick={() => {
                                setIntroVideoError(false)
                                setShowIntroVideo(true)
                              }}
                            >
                              Preview selected video
                            </button>
                          </div>
                        ) : candidate?.intro_video ? (
                          <button
                            type="button"
                            className="mb-4 inline-block text-sm underline"
                            onClick={() => {
                              setIntroVideoError(false)
                              setShowIntroVideo(true)
                            }}
                          >
                            View current intro video
                          </button>
                        ) : (
                          <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">No intro video uploaded</p>
                        )}
                        <div className="upload">
                          <input
                            type="file"
                            accept="video/mp4,video/webm,video/quicktime"
                            onChange={handleIntroVideoChange}
                            className="hidden"
                            id="introVideoInput"
                          />
                          <label htmlFor="introVideoInput">
                            <Button
                              type="button"
                              onClick={() => document.getElementById('introVideoInput')?.click()}
                            >
                              Upload Video
                            </Button>
                          </label>
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">MP4, WebM or MOV, max 20 MB</p>
                      </div>
                    </div>
                  </Card>

                  {/* Person Contracted Section */}
                  <Card className="card-border">
                    <div className="card-body">
                      <h4 className="mb-6 font-semibold">Person Contracted at the Time of the Accident</h4>
                      <div className="space-y-4">
                        <div>
                          <label className="form-label mb-2">Full Name</label>
                          <Input
                            value={formData.contracted_person_name}
                            onChange={(e) => handleFieldChange('contracted_person_name', e.target.value)}
                            placeholder="Full name"
                            maxLength={255}
                          />
                        </div>

                        <div>
                          <label className="form-label mb-2">Title</label>
                          <Input
                            value={formData.contracted_person_title}
                            onChange={(e) => handleFieldChange('contracted_person_title', e.target.value)}
                            placeholder="Title"
                            maxLength={255}
                          />
                        </div>

                        <div>
                          <label className="form-label mb-2">Address</label>
                          <Input
                            value={formData.contracted_person_address}
                            onChange={(e) => handleFieldChange('contracted_person_address', e.target.value)}
                            placeholder="Address"
                            maxLength={255}
                          />
                        </div>

                        <div>
                          <label className="form-label mb-2">Phone No</label>
                          <Input
                            type="tel"
                            value={formData.contracted_person_phone}
                            onChange={(e) => handleFieldChange('contracted_person_phone', e.target.value)}
                            placeholder="Phone number"
                            maxLength={255}
                          />
                        </div>
                      </div>
                    </div>
                  </Card>

                  {/* CV is generated from the saved candidate data */}
                  {!isNewCandidate && candidate && (
                    <Card className="card-border">
                      <div className="card-body">
                        <h4 className="mb-2 font-semibold">CV</h4>
                        <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                          Generated from the saved details. Save your changes first to include them.
                        </p>
                        <CandidateCvButtons candidateId={candidate.candidate_id} candidateName={candidate.name} />
                      </div>
                    </Card>
                  )}

                  {/* Account Settings */}
                  {!isNewCandidate && candidate && (
                    <Card className="card-border">
                      <div className="card-body">
                        <h4 className="mb-4 font-semibold">Account Status</h4>
                        <div className="space-y-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-semibold text-sm">ID</p>
                              <p className="text-xs text-gray-500 dark:text-gray-400">Candidate ID</p>
                            </div>
                            <span className="text-sm font-mono">{candidate.candidate_id}</span>
                          </div>
                          <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
                            <div>
                              <p className="font-semibold text-sm">Created</p>
                              <p className="text-xs text-gray-500 dark:text-gray-400">
                                {candidate.created_at ? new Date(candidate.created_at).toLocaleDateString() : '-'}
                              </p>
                            </div>
                          </div>
                          <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
                            <div>
                              <p className="font-semibold text-sm">Updated</p>
                              <p className="text-xs text-gray-500 dark:text-gray-400">
                                {candidate.updated_at ? new Date(candidate.updated_at).toLocaleDateString() : '-'}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    </Card>
                  )}
                </div>
              </div>
            </div>

            {/* Sticky Footer */}
            <div className="bottom-0 left-0 right-0 z-10 mt-8 border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 -mx-4 sm:-mx-8 py-4 sticky">
              <div className="container mx-auto">
                <div className="flex items-center justify-between px-4 sm:px-6 md:px-8">
                  <Button
                    type="button"
                    onClick={() => navigate('/candidates')}
                    variant="default"
                  >
                    <span className="flex gap-1 items-center justify-center">
                      <span className="text-lg">
                        <svg
                          stroke="currentColor"
                          fill="none"
                          strokeWidth="2"
                          viewBox="0 0 24 24"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          height="1em"
                          width="1em"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <path d="M5 12l14 0"></path>
                          <path d="M5 12l4 4"></path>
                          <path d="M5 12l4 -4"></path>
                        </svg>
                      </span>
                      <span>Back</span>
                    </span>
                  </Button>
                  <div className="flex items-center gap-2">
                    {!isNewCandidate && (
                      <Button
                        type="button"
                        onClick={handleDelete}
                        variant="solid"
                        className="bg-transparent border border-red-500 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/10"
                      >
                        <span className="flex gap-1 items-center justify-center">
                          <span className="text-lg">
                            <svg
                              stroke="currentColor"
                              fill="none"
                              strokeWidth="2"
                              viewBox="0 0 24 24"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              height="1em"
                              width="1em"
                              xmlns="http://www.w3.org/2000/svg"
                            >
                              <path d="M4 7l16 0"></path>
                              <path d="M10 11l0 6"></path>
                              <path d="M14 11l0 6"></path>
                              <path d="M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12"></path>
                              <path d="M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3"></path>
                            </svg>
                          </span>
                          <span>Delete</span>
                        </span>
                      </Button>
                    )}
                    <Button type="submit" loading={saving} disabled={scanningPassport || saving}>{isNewCandidate ? 'Create' : 'Save'}</Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </form>
      </div>
      <Dialog isOpen={showIntroVideo} onClose={() => setShowIntroVideo(false)} width={960}>
        {showIntroVideo && (
          <div className="pt-8">
            {introVideoError ? (
              <p className="py-8 text-center" role="alert">
                This video could not be played. The file may be missing, or its format is not supported by this browser. MP4 with H.264 works best.
              </p>
            ) : (
              <video
                src={introVideoFile ? introVideoPreview : `/uploads/candidates/intro_videos/${candidate?.intro_video}`}
                controls
                autoPlay
                playsInline
                className="w-full max-h-[75vh] rounded-lg bg-black"
                onError={() => setIntroVideoError(true)}
              />
            )}
          </div>
        )}
      </Dialog>
    </main>
  )
}

export default EditCandidate
