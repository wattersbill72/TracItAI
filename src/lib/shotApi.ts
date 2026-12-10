import { api } from '@/lib/api'

export interface TagDto {
  id: string
  category: string
  tagKey: string
  tagValue: string
  measuredValue: string | null
  source: 'auto_cv' | 'auto_whisper' | 'auto_nova' | 'user'
  confidence: number | null
  userConfirmed: boolean | null
}
export interface ShotClipDto {
  id: string
  clipId: string
  filename: string
  blobUrl: string
  cameraAngle: 'dtl' | 'face_on' | 'unknown' | null
  durationSeconds: number | null
  trimmedBlobUrl: string | null
  arcOverlayBlobUrl: string | null
  ballFlightData: { frame: number; x: number; y: number; confidence: number; is_apex?: boolean; is_landing?: boolean }[] | null
  cvProcessingStatus: 'pending' | 'queued' | 'processing' | 'complete' | 'failed'
  cvError: string | null
}
export interface ShotDetail {
  id: string
  sessionId: string
  sessionType: 'round' | 'range' | 'short_game'
  shotType: string | null
  drill: string | null
  swingThoughts: string | null
  holeNumber: number | null
  shotNumber: number | null
  club: string | null
  distanceYards: number | null
  /** 'gps' = computed from clip GPS and the green mark. */
  distanceSource: string | null
  lie: string | null
  shotResult: string | null
  pinDistanceFeet: number | null
  sgTotal: number | null
  sgOffTee: number | null
  sgApproach: number | null
  sgAroundGreen: number | null
  sgPutting: number | null
  sgSource: string
  voiceTranscript: string | null
  entryMethod: string | null
  notes: string | null
  prevShotId: string | null
  nextShotId: string | null
  clips: ShotClipDto[]
  tags: TagDto[]
}

export const getShot = (id: string) => api.get<{ shot: ShotDetail }>(`/api/shots/${id}`)
export const editShot = (id: string, body: Record<string, unknown>) => api.put<{ shot: ShotDetail }>(`/api/shots/${id}`, body)
export const saveNotes = (id: string, notes: string) => api.put(`/api/shots/${id}/notes`, { notes })
export const addTag = (id: string, tagCategory: string, tagKey: string) => api.post<{ tag: TagDto }>(`/api/shots/${id}/tags`, { tagCategory, tagKey, source: 'user' })
export const removeTag = (tagId: string) => api.delete(`/api/shot-tags/${tagId}`)
export const setTagConfirmed = (tagId: string, userConfirmed: boolean) => api.put(`/api/shot-tags/${tagId}`, { userConfirmed })
export const bulkConfirm = (tagIds: string[], userConfirmed: boolean) => api.post<{ updated: number }>('/api/shot-tags/bulk-confirm', { tagIds, userConfirmed })
export const saveSgOverride = (id: string, body: { sgOffTee?: number | null; sgApproach?: number | null; sgAroundGreen?: number | null; sgPutting?: number | null; clear?: boolean }) => api.put(`/api/shots/${id}/sg-override`, body)
export const dispatchCv = (shotClipId: string) => api.post('/api/cv/dispatch', { shotClipId })
export const getCvStatus = (shotClipId: string) => api.get<{ status: ShotClipDto['cvProcessingStatus']; error: string | null }>(`/api/cv/status/${shotClipId}`)
