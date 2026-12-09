import { and, asc, eq, gte, inArray, isNull, lt, sql } from 'drizzle-orm'
import { CAUSE_CATEGORIES, EFFECT_CATEGORIES, MISHIT_KEYS } from '../../lib/tags'
import { db } from '../db'
import { holeSummaries, sessions, shotTags, shots } from '../db/schema'
import { notDraft } from './shotService'
import { correlations, previousWindow, rangeStart, round1, round3, type Range, type TaggedShot, type TrendFilter } from './trendsMath'

const MAX_SHOTS = 20000

/** Rounds (sessions) of the caller inside the range. Every trends query starts here, so all are scoped by userId. */
async function roundsInRange(userId: string, range: Range, window?: { from: string; to: string }) {
  return db
    .select({ id: sessions.id, date: sessions.sessionDate })
    .from(sessions)
    .where(
      and(
        eq(sessions.userId, userId),
        eq(sessions.type, 'round'),
        isNull(sessions.deletedAt),
        gte(sessions.sessionDate, window?.from ?? rangeStart(range)),
        window ? lt(sessions.sessionDate, window.to) : undefined,
      ),
    )
    .orderBy(asc(sessions.sessionDate))
}

/** The caller's non-draft shots in the given rounds, narrowed by the optional club and tag filter. */
async function shotsFor(userId: string, sessionIds: string[], filter: TrendFilter = {}) {
  if (!sessionIds.length) return []
  return db
    .select()
    .from(shots)
    .where(
      and(
        eq(shots.userId, userId),
        inArray(shots.sessionId, sessionIds),
        notDraft,
        filter.club ? eq(shots.club, filter.club) : undefined,
        filter.tag
          ? inArray(shots.id, db.select({ id: shotTags.shotId }).from(shotTags).where(and(eq(shotTags.tagKey, filter.tag), sql`${shotTags.userConfirmed} is distinct from false`)))
          : undefined,
      ),
    )
    .limit(MAX_SHOTS)
}

/** A tag counts toward trends unless the user rejected it. */
const live = sql`${shotTags.userConfirmed} is distinct from false`
/** A tag counts as confirmed when the user added or accepted it. */
const confirmed = sql`(${shotTags.userConfirmed} = true or ${shotTags.source} = 'user')`

interface CoreStats {
  avgScore: number | null
  firPct: number | null
  girPct: number | null
  avgPutts: number | null
  pullRate: number | null
}

/** Scoring and pull-rate stats for a set of rounds. Under a filter, scoring uses only holes where a matching shot was hit. */
async function coreStats(userId: string, ids: string[], filter: TrendFilter) {
  const holesAll = ids.length ? await db.select().from(holeSummaries).where(and(eq(holeSummaries.userId, userId), inArray(holeSummaries.sessionId, ids))) : []
  const shotRows = await shotsFor(userId, ids, filter)
  const filtered = Boolean(filter.club || filter.tag)
  const played = new Set(shotRows.map((s) => `${s.sessionId}:${s.holeNumber}`))
  const holes = filtered ? holesAll.filter((h) => played.has(`${h.sessionId}:${h.holeNumber}`)) : holesAll

  const byRound = new Map<string, { score: number; holes: number; putts: number }>()
  for (const h of holes) {
    if (h.score == null) continue
    const r = byRound.get(h.sessionId) ?? { score: 0, holes: 0, putts: 0 }
    r.score += h.score
    r.holes++
    r.putts += h.putts ?? 0
    byRound.set(h.sessionId, r)
  }
  // A round counts toward scoring averages only when at least nine holes were entered; a filter makes round totals meaningless.
  const full = filtered ? [] : [...byRound.values()].filter((r) => r.holes >= 9)
  const scored = holes.filter((h) => h.score != null)
  const fir = scored.filter((h) => h.fairwayHit != null)
  const gir = scored.filter((h) => h.gir != null)
  const avg = (xs: number[]) => (xs.length ? round1(xs.reduce((a, b) => a + b, 0) / xs.length) : null)
  const tagged = shotRows.length
    ? await db.select({ shotId: shotTags.shotId }).from(shotTags).where(and(inArray(shotTags.shotId, shotRows.map((s) => s.id)), eq(shotTags.tagKey, 'pull'), live))
    : []
  const stats: CoreStats = {
    avgScore: avg(full.map((r) => r.score)),
    firPct: fir.length ? Math.round((fir.filter((h) => h.fairwayHit).length / fir.length) * 100) : null,
    girPct: gir.length ? Math.round((gir.filter((h) => h.gir).length / gir.length) * 100) : null,
    avgPutts: avg(full.map((r) => r.putts)),
    pullRate: shotRows.length ? Math.round((new Set(tagged.map((t) => t.shotId)).size / shotRows.length) * 100) : null,
  }
  return { stats, shotRows }
}

export async function summary(userId: string, range: Range, filter: TrendFilter = {}) {
  const rounds = await roundsInRange(userId, range)
  const ids = rounds.map((r) => r.id)
  const { stats, shotRows } = await coreStats(userId, ids, filter)
  const prevWindow = previousWindow(range)
  const prev = prevWindow ? await roundsInRange(userId, range, prevWindow) : []
  const previous = prev.length ? (await coreStats(userId, prev.map((r) => r.id), filter)).stats : null
  const [{ n: allTimeRounds }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(sessions)
    .where(and(eq(sessions.userId, userId), eq(sessions.type, 'round'), isNull(sessions.deletedAt)))

  const sgRounds = new Set(shotRows.filter((s) => s.sgTotal !== null).map((s) => s.sessionId))
  const sum = (k: 'sgTotal' | 'sgOffTee' | 'sgApproach' | 'sgAroundGreen' | 'sgPutting') =>
    sgRounds.size ? round3(shotRows.reduce((a, s) => a + Number(s[k] ?? 0), 0) / sgRounds.size) : null
  return {
    totalRounds: rounds.length,
    allTimeRounds,
    ...stats,
    previous,
    sgTotal: sum('sgTotal'),
    sgOffTee: sum('sgOffTee'),
    sgApproach: sum('sgApproach'),
    sgAroundGreen: sum('sgAroundGreen'),
    sgPutting: sum('sgPutting'),
  }
}

/** Share of the round's shots carrying a tag, per round, oldest first. */
export async function attributeTrend(userId: string, key: string, range: Range, filter: TrendFilter = {}) {
  const rounds = await roundsInRange(userId, range)
  if (!rounds.length) return []
  const ids = rounds.map((r) => r.id)
  const shotRows = await shotsFor(userId, ids, filter)
  const tagged = shotRows.length
    ? await db.select({ shotId: shotTags.shotId }).from(shotTags).where(and(inArray(shotTags.shotId, shotRows.map((s) => s.id)), eq(shotTags.tagKey, key), live))
    : []
  const has = new Set(tagged.map((t) => t.shotId))
  return rounds
    .map((r) => {
      const inRound = shotRows.filter((s) => s.sessionId === r.id)
      const count = inRound.filter((s) => has.has(s.id)).length
      return { roundDate: r.date, rate: inRound.length ? round3(count / inRound.length) : 0, count, shots: inRound.length }
    })
    .filter((d) => d.shots > 0)
}

async function confirmedTagMap(userId: string, shotIds: string[]) {
  const map = new Map<string, { key: string; category: string }[]>()
  if (!shotIds.length) return map
  const rows = await db.select({ shotId: shotTags.shotId, key: shotTags.tagKey, category: shotTags.tagCategory }).from(shotTags).where(and(inArray(shotTags.shotId, shotIds), confirmed))
  for (const r of rows) map.set(r.shotId, [...(map.get(r.shotId) ?? []), { key: r.key, category: r.category }])
  return map
}

/** All confirmed-tag shots across the caller's history (not range-limited): correlations need the sample. */
export async function correlationReport(userId: string) {
  const own = await db.select({ id: shots.id }).from(shots).where(and(eq(shots.userId, userId), notDraft, inArray(shots.sessionId, db.select({ id: sessions.id }).from(sessions).where(and(eq(sessions.userId, userId), isNull(sessions.deletedAt)))))).limit(MAX_SHOTS)
  const tagMap = await confirmedTagMap(userId, own.map((s) => s.id))
  const list: TaggedShot[] = own.map((s) => ({ id: s.id, tags: tagMap.get(s.id) ?? [] }))
  return correlations(list, CAUSE_CATEGORIES, EFFECT_CATEGORIES)
}

/** Per-club stats. The club filter does not apply (the table lists every club); the tag filter does. */
export async function byClub(userId: string, range: Range, filter: TrendFilter = {}) {
  const rounds = await roundsInRange(userId, range)
  const shotRows = (await shotsFor(userId, rounds.map((r) => r.id), { tag: filter.tag })).filter((s) => s.club)
  const tags = shotRows.length ? await db.select({ shotId: shotTags.shotId, key: shotTags.tagKey }).from(shotTags).where(and(inArray(shotTags.shotId, shotRows.map((s) => s.id)), live)) : []
  const tagsOf = new Map<string, string[]>()
  for (const t of tags) tagsOf.set(t.shotId, [...(tagsOf.get(t.shotId) ?? []), t.key])
  const clubs = new Map<string, typeof shotRows>()
  for (const s of shotRows) clubs.set(s.club as string, [...(clubs.get(s.club as string) ?? []), s])
  return [...clubs.entries()]
    .map(([club, list]) => {
      const keys = list.flatMap((s) => tagsOf.get(s.id) ?? [])
      const counts = new Map<string, number>()
      for (const k of keys) counts.set(k, (counts.get(k) ?? 0) + 1)
      const dists = list.map((s) => Number(s.distanceYards)).filter((d) => Number.isFinite(d) && d > 0)
      return {
        club,
        shots: list.length,
        rounds: new Set(list.map((s) => s.sessionId)).size,
        avgDistance: dists.length ? Math.round(dists.reduce((a, b) => a + b, 0) / dists.length) : null,
        pullRate: round3(list.filter((s) => (tagsOf.get(s.id) ?? []).includes('pull')).length / list.length),
        mishitRate: round3(list.filter((s) => (tagsOf.get(s.id) ?? []).some((k) => MISHIT_KEYS.includes(k))).length / list.length),
        topTag: [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null,
      }
    })
    .sort((a, b) => b.shots - a.shots)
}

export async function sgTrend(userId: string, range: Range, filter: TrendFilter = {}) {
  const rounds = await roundsInRange(userId, range)
  const shotRows = await shotsFor(userId, rounds.map((r) => r.id), filter)
  return rounds
    .map((r) => {
      const list = shotRows.filter((s) => s.sessionId === r.id && s.sgTotal !== null)
      const sum = (k: 'sgTotal' | 'sgOffTee' | 'sgApproach' | 'sgAroundGreen' | 'sgPutting') => round3(list.reduce((a, s) => a + Number(s[k] ?? 0), 0))
      return { roundDate: r.date, sessionId: r.id, shots: list.length, sgTotal: sum('sgTotal'), sgOffTee: sum('sgOffTee'), sgApproach: sum('sgApproach'), sgAroundGreen: sum('sgAroundGreen'), sgPutting: sum('sgPutting') }
    })
    .filter((d) => d.shots > 0)
}
