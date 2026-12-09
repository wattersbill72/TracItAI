import { and, eq, gte, inArray, isNull, lt, or, sql } from 'drizzle-orm'
import { CAUSE_CATEGORIES, EFFECT_CATEGORIES, MISHIT_KEYS } from '../../lib/tags'
import { db } from '../db'
import { patternInsights, sessions, shotTags, shots } from '../db/schema'
import { loadContexts } from './comparisonService'
import { practiceGapPatterns } from './comparisonMath'
import { detectAll, type Pattern, type PatternShot } from './patternMath'
import { notDraft } from './shotService'

const WINDOW_DAYS = 180
const MAX_SHOTS = 20000
const DISMISS_DAYS = 30
const MAX_CARDS = 8
const NEGATIVE_TAGS = [...MISHIT_KEYS, 'pull', 'push', 'hook', 'slice', 'early_release', 'over_the_top', 'came_off_it', 'rushed', 'hung_back', 'decelerated']
const SEVERITY_ORDER = { alert: 0, insight: 1, info: 2 } as const

/** The caller's round shots from the last six months, each with its live and confirmed tags. */
async function loadPatternShots(userId: string): Promise<PatternShot[]> {
  const since = new Date(Date.now() - WINDOW_DAYS * 86_400_000).toISOString().slice(0, 10)
  const rounds = await db
    .select({ id: sessions.id, date: sessions.sessionDate })
    .from(sessions)
    .where(and(eq(sessions.userId, userId), eq(sessions.type, 'round'), isNull(sessions.deletedAt), gte(sessions.sessionDate, since)))
  if (!rounds.length) return []
  const dateOf = new Map(rounds.map((r) => [r.id, r.date]))
  const rows = await db
    .select()
    .from(shots)
    .where(and(eq(shots.userId, userId), inArray(shots.sessionId, rounds.map((r) => r.id)), notDraft))
    .limit(MAX_SHOTS)
  if (!rows.length) return []
  const tags = await db
    .select({ shotId: shotTags.shotId, key: shotTags.tagKey, category: shotTags.tagCategory, confirmed: sql<boolean>`(${shotTags.userConfirmed} = true or ${shotTags.source} = 'user')` })
    .from(shotTags)
    .where(and(inArray(shotTags.shotId, rows.map((s) => s.id)), sql`${shotTags.userConfirmed} is distinct from false`))
  const live = new Map<string, string[]>()
  const conf = new Map<string, { key: string; category: string }[]>()
  for (const t of tags) {
    live.set(t.shotId, [...(live.get(t.shotId) ?? []), t.key])
    if (t.confirmed) conf.set(t.shotId, [...(conf.get(t.shotId) ?? []), { key: t.key, category: t.category }])
  }
  return rows.map((s) => ({
    id: s.id,
    sessionId: s.sessionId,
    roundDate: dateOf.get(s.sessionId) ?? '',
    holeNumber: s.holeNumber,
    club: s.club,
    sgTotal: s.sgTotal === null ? null : Number(s.sgTotal),
    tags: live.get(s.id) ?? [],
    confirmed: conf.get(s.id) ?? [],
  }))
}

/** Recompute the caller's cards. Active cards are replaced; a card dismissed in the last 30 days is not regenerated. */
export async function generateInsights(userId: string): Promise<number> {
  const cutoff = new Date(Date.now() - DISMISS_DAYS * 86_400_000)
  const dismissed = await db
    .select({ key: patternInsights.patternKey })
    .from(patternInsights)
    .where(and(eq(patternInsights.userId, userId), gte(patternInsights.dismissedAt, cutoff)))
  const blocked = new Set(dismissed.map((d) => d.key))
  const since = new Date(Date.now() - WINDOW_DAYS * 86_400_000).toISOString().slice(0, 10)
  // Practice-gap cards use their own 5-shot floor per context (Issue 048), not the 15-shot floor of the other types.
  const found: Pattern[] = [...detectAll(await loadPatternShots(userId), CAUSE_CATEGORIES, EFFECT_CATEGORIES, NEGATIVE_TAGS), ...practiceGapPatterns(await loadContexts(userId, undefined, since))]
    .filter((p) => !blocked.has(p.key))
    .sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] || b.metricValue - a.metricValue)
    .slice(0, MAX_CARDS)

  const clear = db
    .delete(patternInsights)
    .where(and(eq(patternInsights.userId, userId), or(isNull(patternInsights.dismissedAt), lt(patternInsights.dismissedAt, cutoff))))
  if (!found.length) {
    await clear
    return 0
  }
  const insert = db.insert(patternInsights).values(
    found.map((p) => ({
      userId,
      patternKey: p.key,
      insightType: p.insightType,
      title: p.title,
      description: p.description,
      severity: p.severity,
      metricValue: String(p.metricValue),
      metricLabel: p.metricLabel,
    })),
  )
  await db.batch([clear, insert] as unknown as Parameters<typeof db.batch>[0])
  return found.length
}

export async function listPatterns(userId: string) {
  const rows = await db
    .select()
    .from(patternInsights)
    .where(and(eq(patternInsights.userId, userId), isNull(patternInsights.dismissedAt)))
  const [latest] = await db
    .select({ at: sql<string | null>`max(${patternInsights.generatedAt})` })
    .from(patternInsights)
    .where(eq(patternInsights.userId, userId))
  return {
    generatedAt: latest?.at ?? null,
    patterns: rows
      .sort((a, b) => SEVERITY_ORDER[a.severity as keyof typeof SEVERITY_ORDER] - SEVERITY_ORDER[b.severity as keyof typeof SEVERITY_ORDER] || Number(b.metricValue) - Number(a.metricValue))
      .map((r) => ({ id: r.id, insightType: r.insightType, title: r.title, description: r.description, severity: r.severity, metricValue: r.metricValue === null ? null : Number(r.metricValue), metricLabel: r.metricLabel, generatedAt: r.generatedAt })),
  }
}

/** Soft-dismiss one of the caller's cards. False when it is not theirs. */
export async function dismissPattern(userId: string, id: string): Promise<boolean> {
  const rows = await db
    .update(patternInsights)
    .set({ dismissedAt: new Date() })
    .where(and(eq(patternInsights.id, id), eq(patternInsights.userId, userId)))
    .returning({ id: patternInsights.id })
  return rows.length > 0
}
