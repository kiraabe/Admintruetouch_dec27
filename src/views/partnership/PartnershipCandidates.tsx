import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router'
import Cookies from 'js-cookie'
import CandidateCvButtons, { openCandidateCv } from '@/components/shared/CandidateCvButtons'
import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Dialog from '@/components/ui/Dialog'
import Checkbox from '@/components/ui/Checkbox'
import Pagination from '@/components/ui/Pagination'
import Dropdown from '@/components/ui/Dropdown'
import { notify } from '@/utils/notification'
import { useSessionUser } from '@/store/authStore'
import { apiCreateNotification } from '@/services/CommonService'
import { getCandidateProfilePictureUrl } from '@/utils/imageUrl'
import { parseSkillLevel } from '@/utils/skillLevel'

interface Candidate {
  id: number
  candidate_id: string
  name: string
  passport_number: string | null
  phone_number: string | null
  gender: string | null
  age: number | null
  date_of_birth: string | null
  nationality: string | null
  religion: string | null
  marital_status: string | null
  occupation: string | null
  job_category: string | null
  skill_level: string | null
  education_level: string | null
  language_skills: string | null
  country: string | null
  preferred_work_country: string | null
  city: string | null
  current_location: string | null
  profile_picture: string | null
  medical_status: string | null
  weight: string | null
  height: string | null
  monthly_salary: string | null
  monthly_salary_currency: string | null
  experience: string | null
  experience_entries: { country: string; years: number }[] | null
  contracted_person_name: string | null
  contracted_person_title: string | null
  contracted_person_address: string | null
  contracted_person_phone: string | null
  number_of_children: number | null
  intro_video: string | null
  status: string | null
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

const EDUCATION_LEVELS = ['Primary', 'Secondary', 'Diploma', 'Bachelor', 'Master', 'PhD']
const SKILL_LEVELS = ['Entry', 'Intermediate', 'Advanced', 'Expert']
const GENDERS = ['Male', 'Female', 'Other']
const MARITAL_STATUS = ['Single', 'Married', 'Divorced', 'Widowed']
const RELIGIONS = ['Christian', 'Muslim', 'Hinduism', 'Buddhism', 'Judaism', 'Sikhism', 'Atheism', 'Agnosticism', 'Other']
const LANGUAGES = ['English', 'Spanish', 'French', 'German', 'Mandarin', 'Arabic', 'Portuguese', 'Russian', 'Japanese', 'Hindi']
const COUNTRIES = ['India', 'Philippines', 'Indonesia', 'Vietnam', 'Thailand', 'Malaysia', 'Singapore', 'Sri Lanka', 'Bangladesh', 'Myanmar', 'Ethiopia']
const MEDICAL_STATUS = ['Fit', 'Fit with restrictions', 'Unfit', 'Under review', 'Not assessed']

const SELECT_FILTER_KEYS: (keyof Candidate)[] = ['job_category', 'skill_level', 'gender', 'religion']

const PartnershipCandidates = () => {
  const navigate = useNavigate()
  const user = useSessionUser((state) => state.user)
  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [filteredCandidates, setFilteredCandidates] = useState<Candidate[]>([])
  const [selectedCandidates, setSelectedCandidates] = useState<string[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [showInfoModal, setShowInfoModal] = useState(false)
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null)
  const [expandedVideo, setExpandedVideo] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [filters, setFilters] = useState<Partial<Candidate> & { experience_country?: string }>({})
  const [activeTab, setActiveTab] = useState('available')
  const [sortColumn, setSortColumn] = useState<string | null>(null)
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc')
  const [currentPage, setCurrentPage] = useState(1)
  const [totalCandidates, setTotalCandidates] = useState(0)
  const pageSize = 10

  useEffect(() => {
    fetchCandidates(currentPage)
  }, [currentPage, user.partnershipId])

  const handleSort = (column: string) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc')
    } else {
      setSortColumn(column)
      setSortDirection('asc')
    }
  }

  useEffect(() => {
    let filtered = candidates

    filtered = filtered.filter((c) => c.status === activeTab)

    if (searchTerm) {
      filtered = filtered.filter(
        (c) =>
          c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          c.phone_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          c.nationality?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          c.preferred_work_country?.toLowerCase().includes(searchTerm.toLowerCase())
      )
    }

    if (Object.keys(filters).length > 0) {
      filtered = filtered.filter((c) => {
        return Object.entries(filters).every(([key, value]) => {
          if (!value) return true
          if (key === 'experience_country') {
            const search = String(value).toLowerCase()
            return (c.experience_entries ?? []).some((entry) => entry.country.toLowerCase().includes(search))
          }
          const candidateValue = c[key as keyof Candidate]
          if (typeof candidateValue === 'string') {
            const search = String(value).toLowerCase()
            return SELECT_FILTER_KEYS.includes(key as keyof Candidate)
              ? candidateValue.toLowerCase() === search
              : candidateValue.toLowerCase().includes(search)
          }
          return candidateValue === value
        })
      })
    }

    if (sortColumn) {
      filtered.sort((a, b) => {
        const aValue = a[sortColumn as keyof Candidate]
        const bValue = b[sortColumn as keyof Candidate]

        if (aValue === null || aValue === undefined) return 1
        if (bValue === null || bValue === undefined) return -1

        let comparison = 0
        if (typeof aValue === 'string' && typeof bValue === 'string') {
          comparison = aValue.toLowerCase().localeCompare(bValue.toLowerCase())
        } else if (typeof aValue === 'number' && typeof bValue === 'number') {
          comparison = aValue - bValue
        } else {
          comparison = String(aValue).localeCompare(String(bValue))
        }

        return sortDirection === 'asc' ? comparison : -comparison
      })
    }

    setFilteredCandidates(filtered)
  }, [candidates, searchTerm, filters, activeTab, sortColumn, sortDirection])

  const getAuthHeaders = () => {
    const token = Cookies.get('token') || localStorage.getItem('token')
    return {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    }
  }

  const fetchCandidates = async (page: number) => {
    try {
      setLoading(true)
      const partnershipQuery = user.partnershipId
        ? `&partnership_id=${encodeURIComponent(user.partnershipId)}`
        : ''
      const response = await fetch(`/api/candidates?page=${page}&limit=${pageSize}${partnershipQuery}`, {
        headers: getAuthHeaders(),
      })
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`)
      }
      const text = await response.text()
      if (!text) {
        console.warn('Empty response from /api/candidates')
        setCandidates([])
        notify.error('Error', 'Empty response from server')
        return
      }
      const data = JSON.parse(text)
      if (data.success) {
        setCandidates(data.data || [])
        setTotalCandidates(data.total || 0)
      } else {
        console.error('API returned success: false', data)
        setCandidates([])
        notify.error('Error', data.message || 'Failed to fetch candidates')
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'An unexpected error occurred'
      console.error('Error fetching candidates:', error)
      setCandidates([])
      notify.error('Fetch Error', errorMsg)
    } finally {
      setLoading(false)
    }
  }

  const handleRequest = async () => {
    try {
      if (!user.partnershipId) {
        notify.error('Error', 'Partnership ID not found. Please sign in again.')
        return
      }

      const selectedCandidateIds = selectedCandidates

      const response = await fetch('/api/standard-requests/own/create', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          company_name: 'Partnership Candidates Request',
          contact_person: user.userName || 'User',
          email: user.email || '',
          position: 'Partnership Candidates',
          number_of_employees: selectedCandidates.length,
          status: 'Pending',
          candidateIds: selectedCandidateIds,
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to create request')
      }

      const responseData = await response.json()
      const requestId = responseData.data?.request_id

      // Update candidate statuses to 'processing' when partnership request is submitted
      const updateStatusPromises = selectedCandidates.map((candidateId) =>
        fetch(`/api/candidates/${candidateId}`, {
          method: 'PUT',
          headers: getAuthHeaders(),
          body: JSON.stringify({ status: 'processing' }),
        })
      )

      await Promise.all(updateStatusPromises)

      // Send notification to the partnership user who created the request
      try {
        await apiCreateNotification({
          target: 'Partnership Request',
          description: `Your request for ${selectedCandidates.length} candidate(s) in Partnership Candidates position has been submitted and is pending admin review`,
          type: 1,
          location: 'partnership',
          locationLabel: 'Partnership Request',
          status: 'Pending',
          user_id: user.userId,
          related_entity_id: requestId,
          related_entity_type: 'standard_request',
        })
      } catch (notifError) {
        console.error('Failed to create notification:', notifError)
      }

      notify.success('Success', `Standard request created for ${selectedCandidates.length} candidate(s) - Status changed to processing`)
      setSelectedCandidates([])
      fetchCandidates(currentPage)
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'An unexpected error occurred'
      notify.error('Error', errorMsg)
    }
  }

  // Downloads one CV per selected candidate, or per listed candidate when none are selected.
  const handleDownload = async () => {
    const targets = selectedCandidates.length
      ? candidates.filter((c) => selectedCandidates.includes(c.candidate_id))
      : filteredCandidates
    if (targets.length === 0) {
      notify.error('Error', 'No candidates to download')
      return
    }

    setDownloading(true)
    for (const candidate of targets) {
      await openCandidateCv(candidate.candidate_id, candidate.name, 'download')
      // A short pause stops the browser from dropping back-to-back downloads.
      await new Promise((resolve) => setTimeout(resolve, 400))
    }
    setDownloading(false)
  }

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedCandidates(filteredCandidates.filter((c) => c.status?.toLowerCase() === 'available').map((c) => c.candidate_id))
    } else {
      setSelectedCandidates([])
    }
  }

  const handleSelectCandidate = (candidateId: string, checked: boolean) => {
    const candidate = candidates.find((c) => c.candidate_id === candidateId)
    if (!candidate || candidate.status?.toLowerCase() !== 'available') {
      return
    }
    if (checked) {
      setSelectedCandidates([...selectedCandidates, candidateId])
    } else {
      setSelectedCandidates(selectedCandidates.filter((id) => id !== candidateId))
    }
  }

  return (
    <Card>
      <div className="flex flex-col gap-4">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
          <h3 className="text-xl font-bold">Partnership Candidates</h3>
          <div className="flex flex-col md:flex-row gap-3">
            {selectedCandidates.length > 0 && (
              <button
                onClick={handleRequest}
                className="button bg-primary text-white hover:bg-primary/90 h-12 rounded-xl px-5 py-2 button-press-feedback"
              >
                <span className="flex gap-1 items-center justify-center">
                  <span>Request ({selectedCandidates.length})</span>
                </span>
              </button>
            )}
            <button
              onClick={handleDownload}
              disabled={downloading}
              className="button bg-white border border-gray-300 dark:bg-gray-700 dark:border-gray-700 ring-primary dark:ring-white hover:border-primary dark:hover:border-white hover:ring-1 hover:text-primary dark:hover:text-white dark:hover:bg-transparent text-gray-600 dark:text-gray-100 h-12 rounded-xl px-5 py-2 button-press-feedback"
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
                    <path d="M19 18a3.5 3.5 0 0 0 0 -7h-1a5 4.5 0 0 0 -11 -2a4.6 4.4 0 0 0 -2.1 8.4"></path>
                    <path d="M12 13l0 9"></path>
                    <path d="M9 19l3 3l3 -3"></path>
                  </svg>
                </span>
                <span>
                  {downloading
                    ? 'Downloading...'
                    : selectedCandidates.length > 0
                      ? `Download CVs (${selectedCandidates.length})`
                      : 'Download CVs'}
                </span>
              </span>
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 border-b border-gray-200 dark:border-gray-700">
          {['available', 'processing', 'employee'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 font-medium transition-colors ${
                activeTab === tab
                  ? 'text-primary border-b-2 border-primary'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-300'
              }`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>

        {/* Search and Filter */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
          <div className="input-wrapper relative flex-1">
            <Input
              placeholder="Quick search..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="h-12 focus:ring-primary focus-within:ring-primary focus-within:border-primary focus:border-primary"
            />
            <div className="input-suffix-end absolute right-3 top-1/2 transform -translate-y-1/2">
              <svg
                stroke="currentColor"
                fill="none"
                strokeWidth="2"
                viewBox="0 0 24 24"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-lg"
                height="1em"
                width="1em"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path d="M10 10m-7 0a7 7 0 1 0 14 0a7 7 0 0 0 -14 0"></path>
                <path d="M21 21l-6 -6"></path>
              </svg>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[12rem] flex-1">
            <label className="form-label">Job Category</label>
            <select
              value={filters.job_category || ''}
              onChange={(e) => setFilters({ ...filters, job_category: e.target.value })}
              className="w-full h-10 px-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
            >
              <option value="">All categories</option>
              {JOB_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-[10rem] flex-1">
            <label className="form-label">Skill Level</label>
            <select
              value={filters.skill_level || ''}
              onChange={(e) => setFilters({ ...filters, skill_level: e.target.value })}
              className="w-full h-10 px-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
            >
              <option value="">All levels</option>
              {SKILL_LEVELS.map((level) => (
                <option key={level} value={level}>
                  {level}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-[10rem] flex-1">
            <label className="form-label">Gender</label>
            <select
              value={filters.gender || ''}
              onChange={(e) => setFilters({ ...filters, gender: e.target.value })}
              className="w-full h-10 px-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
            >
              <option value="">All genders</option>
              {GENDERS.map((gender) => (
                <option key={gender} value={gender}>
                  {gender}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-[10rem] flex-1">
            <label className="form-label">Religion</label>
            <select
              value={filters.religion || ''}
              onChange={(e) => setFilters({ ...filters, religion: e.target.value })}
              className="w-full h-10 px-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
            >
              <option value="">All religions</option>
              {RELIGIONS.map((religion) => (
                <option key={religion} value={religion}>
                  {religion}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-[10rem] flex-1">
            <label className="form-label">Preferred Work Country</label>
            <Input
              placeholder="Filter by preferred work country"
              value={filters.preferred_work_country || ''}
              onChange={(e) => setFilters({ ...filters, preferred_work_country: e.target.value })}
            />
          </div>

          <div className="min-w-[10rem] flex-1">
            <label className="form-label">Experience</label>
            <select
              value={filters.experience || ''}
              onChange={(e) => setFilters({ ...filters, experience: e.target.value })}
              className="w-full h-10 px-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
            >
              <option value="">All</option>
              <option value="With experience">With experience</option>
              <option value="No experience">No experience</option>
            </select>
          </div>

          <div className="min-w-[10rem] flex-1">
            <label className="form-label">Experience Country</label>
            <Input
              placeholder="Filter by experience country"
              value={filters.experience_country || ''}
              onChange={(e) => setFilters({ ...filters, experience_country: e.target.value })}
            />
          </div>

          <button
            onClick={() => setFilters({})}
            disabled={Object.keys(filters).length === 0}
            className="h-10 rounded-lg border border-gray-300 dark:border-gray-700 px-4 text-sm hover:border-primary disabled:opacity-50"
          >
            Reset Filters
          </button>
        </div>

        {/* Grid */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
            <Checkbox
              checked={selectedCandidates.length === filteredCandidates.filter((c) => c.status?.toLowerCase() === 'available').length &&
                selectedCandidates.length > 0}
              onChange={(checked) => handleSelectAll(checked as boolean)}
            />
            Select all available
          </label>
          <div className="flex items-center gap-2">
            <select
              value={sortColumn ?? ''}
              onChange={(e) => {
                setSortColumn(e.target.value)
                setSortDirection('asc')
              }}
              className="h-10 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 text-sm"
            >
              <option value="">Sort by</option>
              <option value="name">Name</option>
              <option value="phone_number">Phone</option>
              <option value="job_category">Job Category</option>
              <option value="nationality">Nationality</option>
              <option value="preferred_work_country">Preferred Work Country</option>
              <option value="skill_level">Skill Level</option>
              <option value="status">Status</option>
            </select>
            <button
              onClick={() => setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc')}
              className="h-10 rounded-lg border border-gray-300 dark:border-gray-700 px-3 text-sm hover:border-primary"
              title="Toggle sort direction"
            >
              {sortDirection === 'asc' ? 'Ascending' : 'Descending'}
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-8 text-center text-gray-500">Loading...</div>
        ) : filteredCandidates.length === 0 ? (
          <div className="py-8 text-center text-gray-500">No candidates found</div>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,19rem),1fr))] gap-4">
            {filteredCandidates.map((candidate) => {
              const isAvailable = candidate.status?.toLowerCase() === 'available'
              const isSelected = selectedCandidates.includes(candidate.candidate_id)
              return (
                <div
                  key={candidate.candidate_id}
                  onClick={() => isAvailable && handleSelectCandidate(candidate.candidate_id, !isSelected)}
                  className={`flex min-w-0 flex-col gap-4 rounded-xl border p-4 transition-colors ${
                    isAvailable ? 'cursor-pointer hover:border-primary' : ''
                  } ${
                    isSelected
                      ? 'border-primary ring-2 ring-primary bg-primary/5'
                      : 'border-gray-200 dark:border-gray-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-1 items-center gap-3 min-w-0">
                      <div className="shrink-0" onClick={(e) => e.stopPropagation()}>
                        <Checkbox
                          checked={isSelected}
                          onChange={(checked) => handleSelectCandidate(candidate.candidate_id, checked as boolean)}
                          disabled={!isAvailable}
                        />
                      </div>
                      <img
                        src={getCandidateProfilePictureUrl(candidate.candidate_id, candidate.profile_picture)}
                        alt={candidate.name}
                        className="w-20 h-20 rounded-full object-cover shrink-0"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = '/img/placeholder-avatar.png'
                        }}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold break-words">{candidate.name}</p>
                        <p className="text-xs text-gray-500 break-words">{candidate.job_category || '-'}</p>
                        <span className={`mt-1 inline-block px-3 py-1 rounded-full text-xs font-semibold capitalize ${
                          candidate.status === 'available'
                            ? 'bg-emerald-200 text-emerald-900 dark:bg-emerald-900 dark:text-emerald-200'
                            : candidate.status === 'processing'
                            ? 'bg-blue-200 text-blue-900 dark:bg-blue-900 dark:text-blue-200'
                            : candidate.status === 'employee'
                            ? 'bg-purple-200 text-purple-900 dark:bg-purple-900 dark:text-purple-200'
                            : 'bg-gray-200 text-gray-900 dark:bg-gray-700 dark:text-gray-300'
                        }`}>
                          {candidate.status || 'Unknown'}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <Dropdown
                        renderTitle={
                          <button className="inline-flex items-center justify-center px-2 py-1 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200 rounded transition-colors" title="Actions">
                            <svg
                              stroke="currentColor"
                              fill="currentColor"
                              strokeWidth="0"
                              viewBox="0 0 24 24"
                              height="1.2em"
                              width="1.2em"
                              xmlns="http://www.w3.org/2000/svg"
                            >
                              <path d="M12 3c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 14c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0-7c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"></path>
                            </svg>
                          </button>
                        }
                        menuClass="w-48"
                        placement="bottom-end"
                      >
                        <button
                          onClick={() => {
                            setSelectedCandidate(candidate)
                            setShowInfoModal(true)
                          }}
                          className="w-full flex items-center gap-2 px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                        >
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
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                            <circle cx="12" cy="12" r="3"></circle>
                          </svg>
                          <span>View Info</span>
                        </button>
                        <button
                          onClick={() => openCandidateCv(candidate.candidate_id, candidate.name, 'preview')}
                          className="w-full flex items-center gap-2 px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                        >
                          <span>Preview CV</span>
                        </button>
                        <button
                          onClick={() => openCandidateCv(candidate.candidate_id, candidate.name, 'download')}
                          className="w-full flex items-center gap-2 px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                        >
                          <span>Download CV</span>
                        </button>
                      </Dropdown>
                    </div>
                  </div>

                  <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                    <div>
                      <dt className="text-xs text-gray-500">Religion</dt>
                      <dd className="text-gray-900 dark:text-gray-100">{candidate.religion || '-'}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-gray-500">Nationality</dt>
                      <dd className="text-gray-900 dark:text-gray-100">{candidate.nationality || '-'}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-gray-500">Preferred Work Country</dt>
                      <dd className="text-gray-900 dark:text-gray-100">{candidate.preferred_work_country || '-'}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-gray-500">Salary</dt>
                      <dd className="text-gray-900 dark:text-gray-100">{candidate.monthly_salary ? `${candidate.monthly_salary} ${candidate.monthly_salary_currency || 'ETB'}` : '-'}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-gray-500">Number of Children</dt>
                      <dd className="text-gray-900 dark:text-gray-100">{candidate.number_of_children ?? '-'}</dd>
                    </div>
                    <div className="col-span-2 min-w-0" onClick={(e) => e.stopPropagation()}>
                      <dt className="text-xs text-gray-500">Intro Video</dt>
                      <dd className="mt-1 text-gray-900 dark:text-gray-100">
                        {candidate.intro_video ? (
                          <div className="flex flex-col gap-2">
                            <video
                              src={`/uploads/candidates/intro_videos/${candidate.intro_video}`}
                              controls
                              preload="metadata"
                              playsInline
                              className="w-full max-h-64 rounded-lg bg-black"
                            />
                            <button
                              type="button"
                              onClick={() => setExpandedVideo(candidate.intro_video)}
                              className="self-end text-xs text-primary hover:underline"
                            >
                              Expand video
                            </button>
                          </div>
                        ) : (
                          '-'
                        )}
                      </dd>
                    </div>
                  </dl>
                </div>
              )
            })}
          </div>
        )}

        {/* Results count and pagination */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="text-sm text-gray-600 dark:text-gray-400">
            Showing {filteredCandidates.length} of {totalCandidates} results
          </div>
          {totalCandidates > 0 && (
            <Pagination
              currentPage={currentPage}
              pageSize={pageSize}
              total={totalCandidates}
              onChange={(page) => setCurrentPage(page)}
            />
          )}
        </div>
      </div>

      {/* Info Modal - Expanded Resume Style */}
      <Dialog isOpen={showInfoModal} onClose={() => setShowInfoModal(false)} width={1200} scrollable={false}>
        {selectedCandidate && (
          <div className="space-y-6 max-h-[85vh] overflow-y-auto w-full">
            {/* Profile Header */}
            <div className="text-center border-b border-gray-200 dark:border-gray-700 pb-6">
              <div className="flex justify-center mb-4">
                <img
                  src={selectedCandidate.profile_picture ? `/uploads/candidates/profile_pictures/${selectedCandidate.profile_picture}` : '/img/placeholder-avatar.png'}
                  alt={selectedCandidate.name}
                  className="w-32 h-32 rounded-full object-cover border-4 border-primary"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = '/img/placeholder-avatar.png'
                  }}
                />
              </div>
              <h2 className="text-3xl font-bold text-gray-900 dark:text-gray-100">{selectedCandidate.name}</h2>
              <p className="text-primary font-semibold mt-2 text-lg">{selectedCandidate.job_category || 'N/A'}</p>
              <p className="text-gray-600 dark:text-gray-400 mt-1">{selectedCandidate.occupation || 'N/A'}</p>
              {selectedCandidate.candidate_id && (
                <p className="text-xs text-gray-500 dark:text-gray-500 mt-2">ID: {selectedCandidate.candidate_id}</p>
              )}
            </div>

            {/* Status Badge */}
            <div className="flex justify-center">
              <span className={`inline-block px-4 py-2 rounded-full text-sm font-semibold capitalize ${
                selectedCandidate.status === 'available'
                  ? 'bg-emerald-200 text-emerald-900 dark:bg-emerald-900 dark:text-emerald-200'
                  : selectedCandidate.status === 'processing'
                  ? 'bg-blue-200 text-blue-900 dark:bg-blue-900 dark:text-blue-200'
                  : selectedCandidate.status === 'employee'
                  ? 'bg-purple-200 text-purple-900 dark:bg-purple-900 dark:text-purple-200'
                  : 'bg-gray-200 text-gray-900 dark:bg-gray-700 dark:text-gray-300'
              }`}>
                {selectedCandidate.status || 'Unknown'}
              </span>
            </div>

            {/* Contact Information */}
            <div>
              <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100 mb-4 uppercase tracking-widest">Contact Information</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">
                  <p className="text-xs text-gray-600 dark:text-gray-400 font-semibold mb-1">Phone</p>
                  <p className="text-gray-900 dark:text-gray-100 font-medium">{selectedCandidate.phone_number || '-'}</p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">
                  <p className="text-xs text-gray-600 dark:text-gray-400 font-semibold mb-1">Nationality</p>
                  <p className="text-gray-900 dark:text-gray-100 font-medium">{selectedCandidate.nationality || '-'}</p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">
                  <p className="text-xs text-gray-600 dark:text-gray-400 font-semibold mb-1">Country</p>
                  <p className="text-gray-900 dark:text-gray-100 font-medium">{selectedCandidate.country || '-'}</p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">
                  <p className="text-xs text-gray-600 dark:text-gray-400 font-semibold mb-1">Preferred Work Country</p>
                  <p className="text-gray-900 dark:text-gray-100 font-medium">{selectedCandidate.preferred_work_country || '-'}</p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">
                  <p className="text-xs text-gray-600 dark:text-gray-400 font-semibold mb-1">Current Location</p>
                  <p className="text-gray-900 dark:text-gray-100 font-medium">{selectedCandidate.current_location || '-'}</p>
                </div>
              </div>
            </div>

            {/* Professional Information */}
            <div>
              <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100 mb-4 uppercase tracking-widest">Professional Details</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">
                  <p className="text-xs text-gray-600 dark:text-gray-400 font-semibold mb-1">Skill Level</p>
                  <p className="text-gray-900 dark:text-gray-100 font-medium">{parseSkillLevel(selectedCandidate.skill_level)}</p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">
                  <p className="text-xs text-gray-600 dark:text-gray-400 font-semibold mb-1">Education Level</p>
                  <p className="text-gray-900 dark:text-gray-100 font-medium">{selectedCandidate.education_level || '-'}</p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">
                  <p className="text-xs text-gray-600 dark:text-gray-400 font-semibold mb-1">Medical Status</p>
                  <p className="text-gray-900 dark:text-gray-100 font-medium">{selectedCandidate.medical_status || '-'}</p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">
                  <p className="text-xs text-gray-600 dark:text-gray-400 font-semibold mb-1">Language Skills</p>
                  <p className="text-gray-900 dark:text-gray-100 font-medium">{selectedCandidate.language_skills || '-'}</p>
                </div>
                {selectedCandidate.experience && (
                  <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">
                    <p className="text-xs text-gray-600 dark:text-gray-400 font-semibold mb-1">Experience</p>
                    <p className="text-gray-900 dark:text-gray-100 font-medium">{selectedCandidate.experience}</p>
                  </div>
                )}
                {(selectedCandidate.experience_entries ?? []).map((entry, index) => (
                  <div key={index} className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">
                    <p className="text-xs text-gray-600 dark:text-gray-400 font-semibold mb-1">Experience {index + 1}</p>
                    <p className="text-gray-900 dark:text-gray-100 font-medium">{entry.country}, {entry.years} year(s)</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Personal Information */}
            <div>
              <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100 mb-4 uppercase tracking-widest">Personal Information</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {selectedCandidate.gender && (
                  <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">
                    <p className="text-xs text-gray-600 dark:text-gray-400 font-semibold mb-1">Gender</p>
                    <p className="text-gray-900 dark:text-gray-100">{selectedCandidate.gender}</p>
                  </div>
                )}
                {selectedCandidate.age && (
                  <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">
                    <p className="text-xs text-gray-600 dark:text-gray-400 font-semibold mb-1">Age</p>
                    <p className="text-gray-900 dark:text-gray-100">{selectedCandidate.age}</p>
                  </div>
                )}
                {selectedCandidate.date_of_birth && (
                  <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">
                    <p className="text-xs text-gray-600 dark:text-gray-400 font-semibold mb-1">Date of Birth</p>
                    <p className="text-gray-900 dark:text-gray-100">{new Date(selectedCandidate.date_of_birth).toLocaleDateString()}</p>
                  </div>
                )}
                {selectedCandidate.religion && (
                  <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">
                    <p className="text-xs text-gray-600 dark:text-gray-400 font-semibold mb-1">Religion</p>
                    <p className="text-gray-900 dark:text-gray-100">{selectedCandidate.religion}</p>
                  </div>
                )}
                {selectedCandidate.marital_status && (
                  <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">
                    <p className="text-xs text-gray-600 dark:text-gray-400 font-semibold mb-1">Marital Status</p>
                    <p className="text-gray-900 dark:text-gray-100">{selectedCandidate.marital_status}</p>
                  </div>
                )}
                {selectedCandidate.passport_number && (
                  <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">
                    <p className="text-xs text-gray-600 dark:text-gray-400 font-semibold mb-1">Passport Number</p>
                    <p className="text-gray-900 dark:text-gray-100 font-mono">{selectedCandidate.passport_number}</p>
                  </div>
                )}
                {selectedCandidate.weight && (
                  <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">
                    <p className="text-xs text-gray-600 dark:text-gray-400 font-semibold mb-1">Weight (kg)</p>
                    <p className="text-gray-900 dark:text-gray-100">{selectedCandidate.weight}</p>
                  </div>
                )}
                {selectedCandidate.monthly_salary && (
                  <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">
                    <p className="text-xs text-gray-600 dark:text-gray-400 font-semibold mb-1">Monthly Salary</p>
                    <p className="text-gray-900 dark:text-gray-100">{selectedCandidate.monthly_salary} {selectedCandidate.monthly_salary_currency || 'ETB'}</p>
                  </div>
                )}
                {selectedCandidate.height && (
                  <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">
                    <p className="text-xs text-gray-600 dark:text-gray-400 font-semibold mb-1">Height (cm)</p>
                    <p className="text-gray-900 dark:text-gray-100">{selectedCandidate.height}</p>
                  </div>
                )}
              </div>
            </div>

            {(selectedCandidate.contracted_person_name || selectedCandidate.contracted_person_title || selectedCandidate.contracted_person_address || selectedCandidate.contracted_person_phone) && (
              <div>
                <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100 mb-4 uppercase tracking-widest">Person Contracted at the Time of the Accident</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {selectedCandidate.contracted_person_name && (
                    <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">
                      <p className="text-xs text-gray-600 dark:text-gray-400 font-semibold mb-1">Full Name</p>
                      <p className="text-gray-900 dark:text-gray-100 font-medium">{selectedCandidate.contracted_person_name}</p>
                    </div>
                  )}
                  {selectedCandidate.contracted_person_title && (
                    <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">
                      <p className="text-xs text-gray-600 dark:text-gray-400 font-semibold mb-1">Title</p>
                      <p className="text-gray-900 dark:text-gray-100 font-medium">{selectedCandidate.contracted_person_title}</p>
                    </div>
                  )}
                  {selectedCandidate.contracted_person_address && (
                    <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg md:col-span-2">
                      <p className="text-xs text-gray-600 dark:text-gray-400 font-semibold mb-1">Address</p>
                      <p className="text-gray-900 dark:text-gray-100 font-medium">{selectedCandidate.contracted_person_address}</p>
                    </div>
                  )}
                  {selectedCandidate.contracted_person_phone && (
                    <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">
                      <p className="text-xs text-gray-600 dark:text-gray-400 font-semibold mb-1">Phone No</p>
                      <p className="text-gray-900 dark:text-gray-100 font-medium">{selectedCandidate.contracted_person_phone}</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Document & Timestamps */}
            <div>
              <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100 mb-4 uppercase tracking-widest">Timestamps</h3>
              <div className="grid grid-cols-1 gap-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">
                    <p className="text-xs text-gray-600 dark:text-gray-400 font-semibold mb-1">Created</p>
                    <p className="text-sm text-gray-900 dark:text-gray-100">{new Date(selectedCandidate.created_at).toLocaleDateString()} {new Date(selectedCandidate.created_at).toLocaleTimeString()}</p>
                  </div>
                  <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">
                    <p className="text-xs text-gray-600 dark:text-gray-400 font-semibold mb-1">Last Updated</p>
                    <p className="text-sm text-gray-900 dark:text-gray-100">{new Date(selectedCandidate.updated_at).toLocaleDateString()} {new Date(selectedCandidate.updated_at).toLocaleTimeString()}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-2 pt-4 border-t border-gray-200 dark:border-gray-700">
              <Button onClick={() => setShowInfoModal(false)} className="flex-1">Close</Button>
              <CandidateCvButtons candidateId={selectedCandidate.candidate_id} candidateName={selectedCandidate.name} />
            </div>
          </div>
        )}
      </Dialog>

      <Dialog isOpen={!!expandedVideo} onClose={() => setExpandedVideo(null)} width={960} scrollable={false}>
        {expandedVideo && (
          <video
            src={`/uploads/candidates/intro_videos/${expandedVideo}`}
            controls
            autoPlay
            playsInline
            className="w-full max-h-[80vh] rounded-lg bg-black"
          />
        )}
      </Dialog>

    </Card>
  )
}

export default PartnershipCandidates
