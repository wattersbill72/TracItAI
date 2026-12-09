import { api } from '@/lib/api'
import type { PracticeShot } from '@/lib/practice'

export type PracticeType = 'range' | 'short_game'
export interface PracticeShotDto extends PracticeShot {
  tags: string[]
  entryMethod: string | null
}
export interface PracticeSession {
  session: { id: string; type: PracticeType; sessionDate: string; intention: string | null }
  shots: PracticeShotDto[]
  clipCount: number
}
export interface SessionListItem {
  id: string
  type: 'round' | 'range' | 'short_game'
  sessionDate: string
  courseName: string | null
  teeUsed: string | null
  intention: string | null
  keyStat: string
  shotCount: number
}
export interface SessionPage {
  sessions: SessionListItem[]
  total: number
  page: number
  pages: number
}

export const PATHS: Record<PracticeType, string> = { range: '/range', short_game: '/short-game' }

export const listSessions = (params: Record<string, string>) => api.get<SessionPage>(`/api/sessions?${new URLSearchParams(params)}`)
export const createPractice = (body: { type: PracticeType; sessionDate: string; intention?: string; camerasConfigured?: boolean }) =>
  api.post<{ session: { id: string } }>('/api/sessions', body)
export const getPractice = (id: string) => api.get<PracticeSession>(`/api/sessions/${id}`)
export const addRangeShot = (id: string, body: { club: string; distanceYards?: number; drill?: string; swingThoughts?: string }) => api.post<{ id: string }>(`/api/sessions/${id}/practice-shots`, body)
export const addShortGameShot = (id: string, body: { shotType: string; club: string; distance: number; made: boolean; swingThoughts?: string }) =>
  api.post<{ id: string }>(`/api/sessions/${id}/practice-shots`, body)
export const deletePracticeShot = (id: string, shotId: string) => api.delete<{ success: boolean }>(`/api/sessions/${id}/practice-shots?shotId=${shotId}`)
export const deleteSession = (id: string) => api.delete<{ success: boolean }>(`/api/sessions/${id}`)
