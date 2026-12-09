import { and, eq, inArray, isNull } from 'drizzle-orm'
import { db } from '../db'
import { sessions, shotTags, shots } from '../db/schema'
import { UUID_RE } from './courseService'

export type TagRow = typeof shotTags.$inferSelect

export const tagDto = (t: TagRow) => ({
  id: t.id,
  category: t.tagCategory,
  tagKey: t.tagKey,
  tagValue: t.tagValue,
  measuredValue: t.measuredValue,
  source: t.source,
  confidence: t.confidence === null ? null : Number(t.confidence),
  userConfirmed: t.userConfirmed,
})

/** The caller's own shot, or null. */
export async function loadOwnedShot(userId: string, id: string) {
  if (!UUID_RE.test(id)) return null
  const [s] = await db.select().from(shots).where(and(eq(shots.id, id), eq(shots.userId, userId), inArray(shots.sessionId, db.select({ id: sessions.id }).from(sessions).where(and(eq(sessions.userId, userId), isNull(sessions.deletedAt)))))).limit(1)
  return s ?? null
}

/** A tag whose shot belongs to the caller, or null. */
export async function loadOwnedTag(userId: string, id: string) {
  if (!UUID_RE.test(id)) return null
  const [row] = await db
    .select({ tag: shotTags })
    .from(shotTags)
    .innerJoin(shots, eq(shots.id, shotTags.shotId))
    .where(and(eq(shotTags.id, id), eq(shots.userId, userId)))
    .limit(1)
  return row?.tag ?? null
}
