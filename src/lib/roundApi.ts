import { api } from '@/lib/api'
import type { HoleOverride } from '@/lib/sessionApi'

export interface RoundHole {
  number: number
  par: number
  yards: number | null
}
export interface HoleSummaryDto {
  holeNumber: number
  par: number | null
  score: number | null
  fairwayHit: boolean | null
  fairwayMissDirection: 'left' | 'right' | null
  gir: boolean | null
  putts: number | null
  penaltyStrokes: number
  notes: string | null
}
export interface ShotDto {
  id: string
  holeNumber: number
  shotNumber: number
  club: string | null
  distanceYards: number | null
  distanceSource: string | null
  lie: string | null
  shotResult: string | null
  pinDistanceFeet: number | null
  sgTotal: number | null
  sgCategory: 'off_tee' | 'approach' | 'around_green' | 'putting' | null
  entryMethod: string | null
}
export interface RoundDetail {
  session: {
    id: string
    type: string
    sessionDate: string
    courseId: string | null
    courseName: string | null
    teeUsed: string | null
    weatherConditions: string | null
    temperatureF: number | null
    windDescription: string | null
  }
  holes: RoundHole[]
  overrides: HoleOverride[]
  holeSummaries: HoleSummaryDto[]
  shots: ShotDto[]
  clipCount: number
}

export const getRound = (id: string) => api.get<RoundDetail>(`/api/sessions/${id}`)

export interface HoleSummaryInput {
  score: number
  fairwayHit?: boolean | null
  fairwayMissDirection?: 'left' | 'right' | null
  gir?: boolean | null
  putts?: number | null
  penaltyStrokes: number
  notes?: string | null
}
export interface ShotDraftInput {
  shotNumber: number
  club: string | null
  distanceYards: number | null
  lie: string
  shotResult: string | null
  pinDistanceFeet: number | null
  entryMethod: 'form' | 'voice'
}

export const saveHoleSummary = (id: string, hole: number, body: HoleSummaryInput) =>
  api.post(`/api/sessions/${id}/holes/${hole}/summary`, body)
export const saveHoleShotList = (id: string, hole: number, shots: ShotDraftInput[]) =>
  api.put<{ shots: ShotDto[] }>(`/api/sessions/${id}/holes/${hole}/shots`, { shots })

export const LIE_LABELS: Record<string, string> = {
  tee: 'Tee', fairway: 'Fairway', rough: 'Rough', deep_rough: 'Deep rough', sand: 'Sand', recovery: 'Recovery', fringe: 'Fringe', green: 'Green',
}
export const RESULT_LABELS: Record<string, string> = {
  fairway: 'Fairway', left_rough: 'Left rough', right_rough: 'Right rough', sand: 'Sand', ob: 'OB', water: 'Water', green: 'Green', holed: 'Holed',
}

export interface RoundEdit {
  sessionDate: string
  weatherConditions: string | null
  temperatureF: number | null
  windDescription: string | null
}
export const updateRound = (id: string, body: RoundEdit) => api.put<RoundDetail>(`/api/sessions/${id}`, body)

export interface HoleView {
  number: number
  courseId: string | null
  teeName: string | null
  par: number
  yards: number | null
  summary: { score: number | null; fairwayHit: boolean | null; fairwayMissDirection: string | null; gir: boolean | null; putts: number | null; penaltyStrokes: number } | null
  shots: (ShotDto & { tagCount: number; hasUnconfirmedTags: boolean; hasClip: boolean })[]
  clips: { id: string; filename: string; cameraAngle: string | null; durationSeconds: number | null }[]
  sgSummary: { total: number; offTee: number; approach: number; aroundGreen: number; putting: number }
  prevHole: number | null
  nextHole: number | null
}
export const getHole = (sessionId: string, n: number) => api.get<{ hole: HoleView }>(`/api/sessions/${sessionId}/holes/${n}`)
