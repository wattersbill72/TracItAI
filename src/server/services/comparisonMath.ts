/** Pure range-versus-course comparison for one club. */
import { tagLabel } from '../../lib/tags'
import { round3 } from './trendsMath'
import type { Pattern } from './patternMath'

export const MIN_COMPARE_SHOTS = 5
export const GAP_THRESHOLD = 0.15

export interface CtxShot {
  tags: string[]
  distanceYards: number | null
}

export interface ContextStats {
  shots: number
  pullRate: number
  earlyReleaseRate: number
  avgDistance: number | null
  topTag: string | null
}

export function contextStats(shots: CtxShot[]): ContextStats {
  const n = shots.length
  const rate = (key: string) => (n ? round3(shots.filter((s) => s.tags.includes(key)).length / n) : 0)
  const counts = new Map<string, number>()
  for (const s of shots) for (const t of s.tags) counts.set(t, (counts.get(t) ?? 0) + 1)
  const dists = shots.map((s) => s.distanceYards).filter((d): d is number => d !== null && d > 0)
  return {
    shots: n,
    pullRate: rate('pull'),
    earlyReleaseRate: rate('early_release'),
    avgDistance: dists.length ? Math.round(dists.reduce((a, b) => a + b, 0) / dists.length) : null,
    topTag: [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null,
  }
}

export interface Comparison {
  range: ContextStats
  course: ContextStats
  /** True when both contexts have at least MIN_COMPARE_SHOTS shots. */
  enough: boolean
  /** Metrics where the course rate is worse than the range rate by more than the threshold. */
  gaps: { metric: 'pull' | 'early_release'; range: number; course: number }[]
}

export function compare(range: CtxShot[], course: CtxShot[]): Comparison {
  const r = contextStats(range)
  const c = contextStats(course)
  const enough = r.shots >= MIN_COMPARE_SHOTS && c.shots >= MIN_COMPARE_SHOTS
  const gaps: Comparison['gaps'] = []
  if (enough) {
    if (c.pullRate - r.pullRate > GAP_THRESHOLD) gaps.push({ metric: 'pull', range: r.pullRate, course: c.pullRate })
    if (c.earlyReleaseRate - r.earlyReleaseRate > GAP_THRESHOLD) gaps.push({ metric: 'early_release', range: r.earlyReleaseRate, course: c.earlyReleaseRate })
  }
  return { range: r, course: c, enough, gaps }
}

const pct = (n: number) => Math.round(n * 100)

/** A pattern card per club whose course mechanics break down against the range. */
export function practiceGapPatterns(byClub: Map<string, { range: CtxShot[]; course: CtxShot[] }>): Pattern[] {
  const out: Pattern[] = []
  for (const [club, { range, course }] of byClub) {
    const cmp = compare(range, course)
    if (!cmp.gaps.length) continue
    const worst = [...cmp.gaps].sort((a, b) => b.course - b.range - (a.course - a.range))[0]
    const label = tagLabel(worst.metric)
    out.push({
      key: `practice_gap:${club}`,
      insightType: 'practice_gap',
      severity: 'alert',
      title: `Pressure or routine gap on ${club}`,
      description: `${club} ${label} rate is ${pct(worst.range)}% on the range and ${pct(worst.course)}% on the course. This usually points to a pressure or pre-shot routine issue.`,
      metricValue: round3(worst.course - worst.range),
      metricLabel: `${club} ${label} gap`,
    })
  }
  return out.sort((a, b) => b.metricValue - a.metricValue).slice(0, 2)
}
