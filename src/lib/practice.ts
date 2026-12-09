/** Pure grouping for practice session views. */

export interface PracticeShot {
  id: string
  shotNumber: number | null
  club: string | null
  shotType: string | null
  distanceYards: number | null
  pinDistanceFeet: number | null
  shotResult: string | null
  drill: string | null
  swingThoughts: string | null
}

/** Shots grouped by club, most-used club first; shots keep their entry order. */
export function groupByClub<T extends { club: string | null; shotNumber: number | null }>(list: T[]): { club: string; shots: T[] }[] {
  const map = new Map<string, T[]>()
  for (const s of list) map.set(s.club ?? 'Unknown', [...(map.get(s.club ?? 'Unknown') ?? []), s])
  return [...map.entries()]
    .map(([club, shots]) => ({ club, shots: shots.sort((a, b) => (a.shotNumber ?? 0) - (b.shotNumber ?? 0)) }))
    .sort((a, b) => b.shots.length - a.shots.length || a.club.localeCompare(b.club))
}

/** Putting distance bands in feet. */
export const PUTT_BANDS: [number, number][] = [[0, 5], [5, 10], [10, 15], [15, 30], [30, 61]]
export const bandLabel = ([lo, hi]: [number, number]) => (hi > 60 ? `${lo}+ ft` : `${lo}–${hi} ft`)

export interface ShortGameSummary {
  chipping: { total: number; rows: { club: string; yards: number; shots: number }[] }
  putting: { total: number; rows: { label: string; shots: number; made: number; pct: number }[] }
}

const isPutt = (s: PracticeShot) => s.shotType === 'putt'
const made = (s: PracticeShot) => s.shotResult === 'holed'

/** "PW from 30 yds: 8 shots" and "10–15 ft: 6 shots · Made 4 (67%)". Chips group by club and 5-yard band. */
export function summarizeShortGame(list: PracticeShot[]): ShortGameSummary {
  const chips = list.filter((s) => !isPutt(s))
  const putts = list.filter(isPutt)
  const chipMap = new Map<string, { club: string; yards: number; shots: number }>()
  for (const s of chips) {
    const yards = Math.round((s.distanceYards ?? 0) / 5) * 5
    const key = `${s.club}:${yards}`
    const row = chipMap.get(key) ?? { club: s.club ?? '?', yards, shots: 0 }
    row.shots++
    chipMap.set(key, row)
  }
  const rows = PUTT_BANDS.map((band) => {
    const inBand = putts.filter((s) => (s.pinDistanceFeet ?? 0) >= band[0] && (s.pinDistanceFeet ?? 0) < band[1])
    const m = inBand.filter(made).length
    return { label: bandLabel(band), shots: inBand.length, made: m, pct: inBand.length ? Math.round((m / inBand.length) * 100) : 0 }
  }).filter((r) => r.shots > 0)
  return {
    chipping: { total: chips.length, rows: [...chipMap.values()].sort((a, b) => b.shots - a.shots || a.yards - b.yards) },
    putting: { total: putts.length, rows },
  }
}
