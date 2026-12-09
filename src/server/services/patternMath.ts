/** Pure pattern detection for coaching cards. No DB access: fed plain shot rows, returns candidate insights. */
import { tagLabel } from '../../lib/tags'
import { correlations, round1, round3, type TaggedShot } from './trendsMath'

export const MIN_PATTERN_SHOTS = 15
export type Severity = 'alert' | 'insight' | 'info'

export interface Pattern {
  /** Stable identity for dedupe and the 30-day dismissal window. */
  key: string
  insightType: 'cause_effect' | 'back_nine' | 'mental_gap' | 'club_outlier' | 'improvement' | 'practice_gap'
  severity: Severity
  title: string
  description: string
  metricValue: number
  metricLabel: string
}

/** One shot with its live (non-rejected) tag keys and the confirmed-tag subset used for cause/effect. */
export interface PatternShot {
  id: string
  sessionId: string
  roundDate: string
  holeNumber: number | null
  club: string | null
  sgTotal: number | null
  tags: string[]
  confirmed: { key: string; category: string }[]
}

const pct = (n: number) => Math.round(n * 100)

/** "Ball too far back predicts early release 73% of the time." Alert above 60%, insight from 40%. */
export function causeEffect(shots: PatternShot[], causeCats: string[], effectCats: string[]): Pattern[] {
  const list: TaggedShot[] = shots.map((s) => ({ id: s.id, tags: s.confirmed }))
  const pop = list.filter((s) => s.tags.length > 0)
  if (pop.length < MIN_PATTERN_SHOTS) return []
  const out: Pattern[] = []
  for (const c of correlations(list, causeCats, effectCats, MIN_PATTERN_SHOTS)) {
    const withCause = pop.filter((s) => s.tags.some((t) => t.key === c.cause))
    if (withCause.length < 5) continue
    const rate = withCause.filter((s) => s.tags.some((t) => t.key === c.effect)).length / withCause.length
    if (rate < 0.4) continue
    out.push({
      key: `cause_effect:${c.cause}:${c.effect}`,
      insightType: 'cause_effect',
      severity: rate > 0.6 ? 'alert' : 'insight',
      title: `${cap(tagLabel(c.cause))} leads to ${tagLabel(c.effect)}`,
      description: `${cap(tagLabel(c.cause))} predicts ${tagLabel(c.effect)} ${pct(rate)}% of the time, across ${withCause.length} shots.`,
      metricValue: round3(rate),
      metricLabel: `${tagLabel(c.effect)} when ${tagLabel(c.cause)}`,
    })
  }
  return out.slice(0, 3)
}

/** Pull rate on holes 1-9 versus 10-18; alert when the back nine is 10+ points worse. */
export function backNine(shots: PatternShot[], tag = 'pull'): Pattern[] {
  const held = shots.filter((s) => s.holeNumber != null)
  const front = held.filter((s) => (s.holeNumber as number) <= 9)
  const back = held.filter((s) => (s.holeNumber as number) >= 10)
  if (front.length < MIN_PATTERN_SHOTS || back.length < MIN_PATTERN_SHOTS) return []
  const rate = (xs: PatternShot[]) => xs.filter((s) => s.tags.includes(tag)).length / xs.length
  const f = rate(front), b = rate(back)
  if (b - f < 0.1) return []
  const rounds = [...new Set(held.map((s) => s.sessionId))].filter((id) => {
    const rf = held.filter((s) => s.sessionId === id && (s.holeNumber as number) <= 9)
    const rb = held.filter((s) => s.sessionId === id && (s.holeNumber as number) >= 10)
    return rf.length > 0 && rb.length > 0
  })
  const worse = rounds.filter((id) => {
    const rf = held.filter((s) => s.sessionId === id && (s.holeNumber as number) <= 9)
    const rb = held.filter((s) => s.sessionId === id && (s.holeNumber as number) >= 10)
    return rate(rb) > rate(rf)
  }).length
  return [{
    key: `back_nine:${tag}`,
    insightType: 'back_nine',
    severity: 'alert',
    title: `${cap(tagLabel(tag))} rate climbs on the back nine`,
    description: `${cap(tagLabel(tag))} rate: holes 1–9 ${pct(f)}% vs holes 10–18 ${pct(b)}%. Worse on the back nine in ${worse} of ${rounds.length} rounds.`,
    metricValue: round3(b - f),
    metricLabel: 'back nine gap',
  }]
}

/** Average SG of 'committed' versus 'tentative' shots. Needs 15 tagged shots overall and 5 in each group. */
export function mentalGap(shots: PatternShot[], good = 'committed', bad = 'tentative'): Pattern[] {
  const avg = (key: string) => {
    const xs = shots.filter((s) => s.tags.includes(key) && s.sgTotal !== null)
    return { n: xs.length, mean: xs.length ? xs.reduce((a, s) => a + (s.sgTotal as number), 0) / xs.length : 0 }
  }
  const g = avg(good), b = avg(bad)
  if (g.n < 5 || b.n < 5 || g.n + b.n < MIN_PATTERN_SHOTS) return []
  const gap = g.mean - b.mean
  if (gap < 0.25) return []
  const sign = (n: number) => `${n >= 0 ? '+' : '−'}${Math.abs(round1(n * 100) / 100).toFixed(2)}`
  return [{
    key: `mental_gap:${good}:${bad}`,
    insightType: 'mental_gap',
    severity: 'insight',
    title: `Commitment is worth ${gap.toFixed(2)} strokes a shot`,
    description: `Shots tagged '${tagLabel(good)}' average ${sign(g.mean)} SG vs '${tagLabel(bad)}' at ${sign(b.mean)} SG.`,
    metricValue: round3(gap),
    metricLabel: 'SG gap per shot',
  }]
}

/** A club whose pull rate is 20+ points above every other club pooled. */
export function clubOutlier(shots: PatternShot[], tag = 'pull'): Pattern[] {
  const withClub = shots.filter((s) => s.club)
  const clubs = [...new Set(withClub.map((s) => s.club as string))]
  const rate = (xs: PatternShot[]) => xs.filter((s) => s.tags.includes(tag)).length / xs.length
  const out: Pattern[] = []
  for (const club of clubs) {
    const own = withClub.filter((s) => s.club === club)
    const rest = withClub.filter((s) => s.club !== club)
    if (own.length < MIN_PATTERN_SHOTS || rest.length < MIN_PATTERN_SHOTS) continue
    const r = rate(own), base = rate(rest)
    if (r - base < 0.2) continue
    out.push({
      key: `club_outlier:${club}:${tag}`,
      insightType: 'club_outlier',
      severity: 'alert',
      title: `${club} ${tagLabel(tag)} rate stands out`,
      description: `${club} ${tagLabel(tag)} rate is ${pct(r)}% — well above your ${pct(base)}% average on every other club.`,
      metricValue: round3(r),
      metricLabel: `${club} ${tagLabel(tag)} rate`,
    })
  }
  return out.sort((a, b) => b.metricValue - a.metricValue).slice(0, 2)
}

/** A negative tag whose rate fell by a quarter or more between the oldest and newest two of the last four rounds. */
export function improvement(shots: PatternShot[], tagKeys: string[]): Pattern[] {
  const dates = new Map<string, string>()
  for (const s of shots) dates.set(s.sessionId, s.roundDate)
  const rounds = [...dates.entries()].sort((a, b) => a[1].localeCompare(b[1])).map(([id]) => id).slice(-4)
  if (rounds.length < 4) return []
  const older = shots.filter((s) => rounds.slice(0, 2).includes(s.sessionId))
  const newer = shots.filter((s) => rounds.slice(2).includes(s.sessionId))
  if (older.length < MIN_PATTERN_SHOTS || newer.length < MIN_PATTERN_SHOTS) return []
  const out: Pattern[] = []
  for (const key of tagKeys) {
    const before = older.filter((s) => s.tags.includes(key)).length / older.length
    const after = newer.filter((s) => s.tags.includes(key)).length / newer.length
    if (before < 0.1 || before - after < 0.05 || after > before * 0.75) continue
    out.push({
      key: `improvement:${key}`,
      insightType: 'improvement',
      severity: 'info',
      title: `${cap(tagLabel(key))} is coming down`,
      description: `${cap(tagLabel(key))} rate is down from ${pct(before)}% to ${pct(after)}% over your last 4 rounds.`,
      metricValue: round3(before - after),
      metricLabel: `${tagLabel(key)} rate drop`,
    })
  }
  return out.sort((a, b) => b.metricValue - a.metricValue).slice(0, 2)
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function detectAll(shots: PatternShot[], causeCats: string[], effectCats: string[], negativeTags: string[]): Pattern[] {
  return [
    ...causeEffect(shots, causeCats, effectCats),
    ...backNine(shots),
    ...mentalGap(shots),
    ...clubOutlier(shots),
    ...improvement(shots, negativeTags),
  ]
}
