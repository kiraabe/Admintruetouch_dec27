import { useState } from 'react'
import Cookies from 'js-cookie'
import Button from '@/components/ui/Button'
import { notify } from '@/utils/notification'

type CvMode = 'preview' | 'download'

export async function openCandidateCv(candidateId: string, candidateName: string, mode: CvMode) {
  // Opened before the request so the browser does not block it as a popup.
  const previewWindow = mode === 'preview' ? window.open('', '_blank') : null
  try {
    const token = Cookies.get('token') || localStorage.getItem('token')
    const response = await fetch(`/api/candidates/${candidateId}/cv${mode === 'download' ? '?download=1' : ''}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    if (!response.ok) {
      const data = await response.json().catch(() => ({}))
      throw new Error(data.error || 'Failed to generate CV')
    }
    const url = URL.createObjectURL(await response.blob())

    if (previewWindow) {
      previewWindow.location.href = url
    } else {
      const link = document.createElement('a')
      link.href = url
      link.download = `${candidateName.trim().replace(/\s+/g, '_') || 'Candidate'}_CV.pdf`
      document.body.appendChild(link)
      link.click()
      link.remove()
    }
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  } catch (error) {
    previewWindow?.close()
    notify.error('Error', error instanceof Error ? error.message : 'Failed to generate CV')
  }
}

const CandidateCvButtons = ({ candidateId, candidateName }: { candidateId: string; candidateName: string }) => {
  const [busy, setBusy] = useState<CvMode | null>(null)

  const run = async (mode: CvMode) => {
    setBusy(mode)
    await openCandidateCv(candidateId, candidateName, mode)
    setBusy(null)
  }

  return (
    <div className="flex flex-1 flex-col sm:flex-row gap-2">
      <Button type="button" className="flex-1" loading={busy === 'preview'} disabled={busy !== null} onClick={() => run('preview')}>
        Preview CV
      </Button>
      <Button type="button" variant="solid" className="flex-1" loading={busy === 'download'} disabled={busy !== null} onClick={() => run('download')}>
        Download CV
      </Button>
    </div>
  )
}

export default CandidateCvButtons
