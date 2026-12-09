import { api } from '@/lib/api'

export type TrendRange = '7' | '30' | '90' | 'season'
export interface TrendFilter {
  club?: string
  tag?: string
}

export interface CoreStats {
  avgScore: number | null
  firPct: number | null
  girPct: number | null
  pullRate: number | null
}
export interface TrendSummary extends CoreStats {
  totalRounds: number
  allTimeRounds: number
  avgPutts: number | null
  previous: (CoreStats & { avgPutts: number | null }) | null
  sgTotal: number | null
  sgOffTee: number | null
  sgApproach: number | null
  sgAroundGreen: number | null
  sgPutting: number | null
}
export interface AttributePoint {
  roundDate: string
  rate: number
  count: number
  shots: number
}
export interface SgPoint {
  roundDate: string
  sessionId: string
  shots: number
  sgTotal: number
  sgOffTee: number
  sgApproach: number
  sgAroundGreen: number
  sgPutting: number
}
export interface ClubStat {
  club: string
  shots: number
  rounds: number
  avgDistance: number | null
  pullRate: number
  mishitRate: number
  topTag: string | null
}
export interface Correlation {
  cause: string
  effect: string
  correlation: number
  sampleSize: number
}
export interface PatternCard {
  id: string
  insightType: string
  title: string
  description: string
  severity: 'alert' | 'insight' | 'info'
  metricValue: number | null
  metricLabel: string | null
  generatedAt: string
}

function qs(range: TrendRange, filter: TrendFilter, extra: Record<string, string> = {}) {
  const p = new URLSearchParams({ range, ...extra })
  if (filter.club) p.set('club', filter.club)
  if (filter.tag) p.set('tag', filter.tag)
  return p.toString()
}

export const trendsApi = {
  summary: (range: TrendRange, f: TrendFilter) => api.get<TrendSummary>(`/api/trends/summary?${qs(range, f)}`),
  attribute: (key: string, range: TrendRange, f: TrendFilter) => api.get<{ data: AttributePoint[] }>(`/api/trends/attribute?${qs(range, f, { key })}`).then((r) => r.data),
  sgTrend: (range: TrendRange, f: TrendFilter) => api.get<{ data: SgPoint[] }>(`/api/trends/sg-trend?${qs(range, f)}`).then((r) => r.data),
  byClub: (range: TrendRange, f: TrendFilter) => api.get<{ clubs: ClubStat[] }>(`/api/trends/by-club?${qs(range, { tag: f.tag })}`).then((r) => r.clubs),
  correlations: () => api.get<{ correlations: Correlation[] }>('/api/trends/correlations').then((r) => r.correlations),
  patterns: () => api.get<{ patterns: PatternCard[]; generatedAt: string | null }>('/api/trends/patterns'),
  generate: () => api.post<{ generated: number }>('/api/trends/generate-insights', {}),
  dismiss: (id: string) => api.delete<{ success: boolean }>(`/api/trends/patterns/${id}`),
}

export interface ContextStats {
  shots: number
  pullRate: number
  earlyReleaseRate: number
  avgDistance: number | null
  topTag: string | null
}
export interface ClubComparison {
  club: string
  range: ContextStats
  course: ContextStats
  enough: boolean
  gaps: { metric: 'pull' | 'early_release'; range: number; course: number }[]
}
export const compareApi = {
  clubs: () => api.get<{ clubs: ClubComparison[] }>('/api/trends/compare').then((r) => r.clubs),
}
