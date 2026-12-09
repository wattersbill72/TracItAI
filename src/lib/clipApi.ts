import { api } from '@/lib/api'
import { useAuthStore } from '@/stores/authStore'

export interface ClipDto {
  id: string
  filename: string
  blobUrl: string
  processingStatus: 'pending' | 'processing' | 'complete' | 'failed'
  gpmfStatus: string
  transcriptStatus: string
  metadataStatus: string
  cameraAngle: 'dtl' | 'face_on' | 'unknown' | null
  angleConfidence: number | null
  holeNumber: number | null
  processingError: string | null
}
export interface ImportClip extends ClipDto {
  matchedShots: number
  needsReview: boolean
  matchedHole: number | null
}
export interface ReviewEntry {
  id: string
  clipId: string
  filename: string
  suggestedAngle: string | null
  suggestedHole: number | null
  confidence: number | null
  priority: 'high' | 'normal'
  breakdown: { name: string; weight: number; score: number; detail: string }[]
}
export interface ImportStatus {
  total: number
  uploaded: number
  processing: number
  matched: number
  needsReview: number
  failed: number
  clips: ImportClip[]
  review: ReviewEntry[]
  accuracy: { resolved: number; angle: number | null; hole: number | null }
}
export interface RoundListItem {
  id: string
  type: 'round' | 'range' | 'short_game'
  sessionDate: string
  teeUsed: string | null
  courseName: string | null
  intention: string | null
}

/** Every session clips can attach to (rounds and practice), newest first. */
export const listRounds = () => api.get<{ sessions: RoundListItem[] }>('/api/sessions?type=all&limit=50').then((r) => ({ rounds: r.sessions }))
export const getImportStatus = (sessionId: string) => api.get<ImportStatus>(`/api/sessions/${sessionId}/clip-import-status`)
export const processClip = (clipId: string, opts: { force?: boolean } = {}) =>
  api.post<{ clip: ClipDto }>(`/api/clips/${clipId}/process${opts.force ? '?force=1' : ''}`)
export const resolveClarification = (id: string, body: { cameraAngle: 'dtl' | 'face_on' | 'discard'; holeNumber: number | null; learnFromThis: boolean }) =>
  api.post(`/api/clarification/${id}/resolve`, body)

/** Direct browser-to-Blob upload (multipart, with progress), then registers the clip. Returns the clip id. */
export async function uploadClip(file: File, sessionId: string, onProgress: (pct: number) => void): Promise<string> {
  const clipId = crypto.randomUUID()
  const token = useAuthStore.getState().accessToken
  // Loaded on demand: the Blob client is only needed when a clip is actually uploaded.
  const { upload } = await import('@vercel/blob/client')
  const blob = await upload(`clips/${useAuthStore.getState().user?.id}/${clipId}/${file.name}`, file, {
    access: 'public',
    handleUploadUrl: '/api/clips/upload-url',
    multipart: true,
    contentType: 'video/mp4',
    clientPayload: JSON.stringify({ sessionId, fileSizeBytes: file.size }),
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    onUploadProgress: (e) => onProgress(e.percentage),
  })
  await api.post('/api/clips/confirm', { clipId, blobUrl: blob.url, sessionId, filename: file.name })
  return clipId
}

export interface DraftShot {
  id: string
  clipId: string | null
  clipFilename: string | null
  holeNumber: number | null
  shotNumber: number | null
  club: string | null
  distanceYards: number | null
  lie: string | null
  shotResult: string | null
  conditions: string[] | null
  swingThoughts: string | null
  confidence: number | null
  voiceTranscript: string | null
}
export interface ConfirmEdits {
  holeNumber?: number | null
  shotNumber?: number | null
  club?: string | null
  distanceYards?: number | null
  lie?: string | null
  shotResult?: string | null
  overwrite?: boolean
}
export const getDrafts = (sessionId: string) => api.get<{ drafts: DraftShot[] }>(`/api/sessions/${sessionId}/draft-shots`)
export const confirmDraft = (shotId: string, body: { action: 'confirm' | 'discard' } & ConfirmEdits) => api.post(`/api/shots/${shotId}/confirm`, body)

export const HIGH_CONFIDENCE = 0.7
