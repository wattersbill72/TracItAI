import { and, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm'
import { db } from '../db'
import { sessions, shotTags, shots } from '../db/schema'
import { compare, type Comparison, type CtxShot } from './comparisonMath'
import { notDraft } from './shotService'

const MAX_SHOTS = 20000

/** The caller's range and on-course shots, by club. Scoped to the caller's own, non-deleted sessions. */
export async function loadContexts(userId: string, club?: string, since?: string): Promise<Map<string, { range: CtxShot[]; course: CtxShot[] }>> {
  const rows = await db
    .select({ id: shots.id, club: shots.club, distance: shots.distanceYards, type: sessions.type })
    .from(shots)
    .innerJoin(sessions, eq(sessions.id, shots.sessionId))
    .where(
      and(
        eq(shots.userId, userId),
        eq(sessions.userId, userId),
        isNull(sessions.deletedAt),
        inArray(sessions.type, ['range', 'round']),
        isNotNull(shots.club),
        club ? eq(shots.club, club) : undefined,
        since ? sql`${sessions.sessionDate} >= ${since}` : undefined,
        notDraft,
      ),
    )
    .limit(MAX_SHOTS)
  const tags = rows.length
    ? await db.select({ shotId: shotTags.shotId, key: shotTags.tagKey }).from(shotTags).where(and(inArray(shotTags.shotId, rows.map((r) => r.id)), sql`${shotTags.userConfirmed} is distinct from false`))
    : []
  const tagsOf = new Map<string, string[]>()
  for (const t of tags) tagsOf.set(t.shotId, [...(tagsOf.get(t.shotId) ?? []), t.key])
  const out = new Map<string, { range: CtxShot[]; course: CtxShot[] }>()
  for (const r of rows) {
    const entry = out.get(r.club as string) ?? { range: [], course: [] }
    const shot: CtxShot = { tags: tagsOf.get(r.id) ?? [], distanceYards: r.distance === null ? null : Number(r.distance) }
    ;(r.type === 'range' ? entry.range : entry.course).push(shot)
    out.set(r.club as string, entry)
  }
  return out
}

export interface ClubComparison extends Comparison {
  club: string
}

/** Every club with shots in both contexts, most-hit first; `enough` says whether the 5-shot floor is met. */
export async function comparableClubs(userId: string): Promise<ClubComparison[]> {
  const all = await loadContexts(userId)
  return [...all.entries()]
    .filter(([, v]) => v.range.length > 0 && v.course.length > 0)
    .map(([club, v]) => ({ club, ...compare(v.range, v.course) }))
    .sort((a, b) => b.range.shots + b.course.shots - (a.range.shots + a.course.shots))
}

export async function compareClub(userId: string, club: string): Promise<ClubComparison | null> {
  const v = (await loadContexts(userId, club)).get(club)
  if (!v || !v.range.length || !v.course.length) return null
  return { club, ...compare(v.range, v.course) }
}
