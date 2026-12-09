import type { HoleSummaryDto, RoundHole, ShotDto } from './roundApi'

export type ScoreTone = 'eagle' | 'birdie' | 'par' | 'bogey' | 'double'

/** Birdie or better green, par neutral, bogey amber, double or worse red. */
export function scoreTone(score: number, par: number): ScoreTone {
  const d = score - par
  return d <= -2 ? 'eagle' : d === -1 ? 'birdie' : d === 0 ? 'par' : d === 1 ? 'bogey' : 'double'
}

export type EntryStatus = 'complete' | 'partial' | 'none'

/** Complete = score entered. Partial = shots or a summary without a score. */
export function entryStatus(summary: HoleSummaryDto | undefined, shotCount: number): EntryStatus {
  if (summary?.score != null) return 'complete'
  return summary || shotCount > 0 ? 'partial' : 'none'
}

export interface RoundStats {
  holesEntered: number
  totalScore: number
  scoreToPar: number
  firHit: number
  firPossible: number
  girHit: number
  girPossible: number
  putts: number
  puttsHoles: number
  sg: { total: number; offTee: number; approach: number; aroundGreen: number; putting: number } | null
}

export function computeStats(holes: RoundHole[], summaries: HoleSummaryDto[], shots: ShotDto[]): RoundStats {
  const parOf = new Map(holes.map((h) => [h.number, h.par]))
  const scored = summaries.filter((s) => s.score != null)
  const fir = scored.filter((s) => s.fairwayHit != null && parOf.get(s.holeNumber) !== 3)
  const gir = scored.filter((s) => s.gir != null)
  const putts = scored.filter((s) => s.putts != null)
  const withSG = shots.filter((s) => s.sgTotal !== null)
  const sum = (cat: ShotDto['sgCategory']) => withSG.filter((s) => s.sgCategory === cat).reduce((a, s) => a + (s.sgTotal ?? 0), 0)
  return {
    holesEntered: scored.length,
    totalScore: scored.reduce((a, s) => a + (s.score ?? 0), 0),
    scoreToPar: scored.reduce((a, s) => a + (s.score ?? 0) - (parOf.get(s.holeNumber) ?? 0), 0),
    firHit: fir.filter((s) => s.fairwayHit).length,
    firPossible: fir.length,
    girHit: gir.filter((s) => s.gir).length,
    girPossible: gir.length,
    putts: putts.reduce((a, s) => a + (s.putts ?? 0), 0),
    puttsHoles: putts.length,
    sg: withSG.length
      ? { total: withSG.reduce((a, s) => a + (s.sgTotal ?? 0), 0), offTee: sum('off_tee'), approach: sum('approach'), aroundGreen: sum('around_green'), putting: sum('putting') }
      : null,
  }
}

export const fmtToPar = (n: number) => (n === 0 ? 'E' : n > 0 ? `+${n}` : `−${Math.abs(n)}`)
export const fmtSG = (n: number) => `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(1)}`
