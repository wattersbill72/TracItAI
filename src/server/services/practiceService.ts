import { randomUUID } from 'node:crypto'
import { and, asc, eq, inArray, max, sql } from 'drizzle-orm'
import type { PracticeShot } from '../../lib/practice'
import type { RangeShotBody, ShortGameShotBody } from '../../lib/schemas/practice'
import { db } from '../db'
import { shotTags, shots } from '../db/schema'
import { notDraft } from './shotService'

export interface PracticeShotDto extends PracticeShot {
  tags: string[]
  entryMethod: string | null
}

const num = (v: string | null) => (v === null ? null : Number(v))

/** The caller's confirmed shots in a practice session, with their live tag keys. Caller must have verified session ownership. */
export async function loadPracticeShots(userId: string, sessionId: string): Promise<PracticeShotDto[]> {
  const rows = await db
    .select()
    .from(shots)
    .where(and(eq(shots.userId, userId), eq(shots.sessionId, sessionId), notDraft))
    .orderBy(asc(shots.shotNumber), asc(shots.createdAt))
  const tags = rows.length
    ? await db
        .select({ shotId: shotTags.shotId, key: shotTags.tagKey })
        .from(shotTags)
        .where(and(inArray(shotTags.shotId, rows.map((r) => r.id)), sql`${shotTags.userConfirmed} is distinct from false`))
    : []
  const byShot = new Map<string, string[]>()
  for (const t of tags) byShot.set(t.shotId, [...(byShot.get(t.shotId) ?? []), t.key])
  return rows.map((s) => ({
    id: s.id,
    shotNumber: s.shotNumber,
    club: s.club,
    shotType: s.shotType,
    distanceYards: num(s.distanceYards),
    pinDistanceFeet: num(s.pinDistanceFeet),
    shotResult: s.shotResult,
    drill: s.drill,
    swingThoughts: s.swingThoughts,
    tags: byShot.get(s.id) ?? [],
    entryMethod: s.entryMethod,
  }))
}

async function nextShotNumber(userId: string, sessionId: string): Promise<number> {
  const [r] = await db.select({ n: max(shots.shotNumber) }).from(shots).where(and(eq(shots.userId, userId), eq(shots.sessionId, sessionId)))
  return (r?.n ?? 0) + 1
}

/** Adds one range shot. No hole, no SG: there is no target distance to measure against. */
export async function addRangeShot(userId: string, sessionId: string, body: RangeShotBody): Promise<string> {
  const id = randomUUID()
  await db.insert(shots).values({
    id,
    userId,
    sessionId,
    shotNumber: await nextShotNumber(userId, sessionId),
    club: body.club,
    distanceYards: body.distanceYards == null ? null : body.distanceYards.toFixed(1),
    drill: body.drill || null,
    swingThoughts: body.swingThoughts || null,
    entryMethod: 'form',
    userConfirmed: true,
  })
  return id
}

/** Adds one short-game shot. Putts store feet in pin_distance_feet; everything else stores yards. A holed shot is result 'holed'. */
export async function addShortGameShot(userId: string, sessionId: string, body: ShortGameShotBody): Promise<string> {
  const id = randomUUID()
  const putt = body.shotType === 'putt'
  await db.insert(shots).values({
    id,
    userId,
    sessionId,
    shotNumber: await nextShotNumber(userId, sessionId),
    club: body.club,
    shotType: body.shotType,
    distanceYards: putt ? null : body.distance.toFixed(1),
    pinDistanceFeet: putt ? body.distance.toFixed(1) : null,
    lie: putt ? 'green' : body.shotType === 'bunker' ? 'sand' : null,
    shotResult: body.made ? 'holed' : null,
    swingThoughts: body.swingThoughts || null,
    entryMethod: 'form',
    userConfirmed: true,
  })
  return id
}

export async function deletePracticeShot(userId: string, sessionId: string, shotId: string): Promise<boolean> {
  const rows = await db
    .delete(shots)
    .where(and(eq(shots.id, shotId), eq(shots.userId, userId), eq(shots.sessionId, sessionId)))
    .returning({ id: shots.id })
  return rows.length > 0
}
