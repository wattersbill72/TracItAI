import { randomUUID } from 'node:crypto'
import { and, asc, eq, sql, isNull } from 'drizzle-orm'
import type { ShotInputBody } from '../../lib/schemas/shot'
import { computeHoleShotSG, isPenaltyShot, type HoleInput, type ShotInput, type SGCategory } from '../../lib/sg'
import { db } from '../db'
import { courseHoles, holeSummaries, sessionHoleOverrides, sessions, shots } from '../db/schema'
import { UUID_RE } from './courseService'

/** Unreviewed voice extractions are drafts: kept out of scorecards, SG and hole shot lists until confirmed. */
export const notDraft = sql`(coalesce(${shots.entryMethod}::text, '') <> 'voice' or ${shots.userConfirmed} is not null)`

type SessionRow = typeof sessions.$inferSelect
type ShotRow = typeof shots.$inferSelect

export interface ShotDto {
  id: string
  holeNumber: number
  shotNumber: number
  club: string | null
  distanceYards: number | null
  /** 'gps' = computed from clip GPS and the green mark (issue 059); null = entered. */
  distanceSource: string | null
  lie: string | null
  shotResult: string | null
  pinDistanceFeet: number | null
  sgTotal: number | null
  sgCategory: SGCategory | null
  entryMethod: string | null
}

const num = (v: string | null) => (v === null ? null : Number(v))

export function shotDto(r: ShotRow): ShotDto {
  const sgCategory: SGCategory | null =
    r.sgOffTee !== null ? 'off_tee' : r.sgApproach !== null ? 'approach' : r.sgAroundGreen !== null ? 'around_green' : r.sgPutting !== null ? 'putting' : null
  return {
    id: r.id,
    holeNumber: r.holeNumber ?? 0,
    shotNumber: r.shotNumber ?? 0,
    club: r.club,
    distanceYards: num(r.distanceYards),
    distanceSource: r.distanceSource,
    lie: r.lie,
    shotResult: r.shotResult,
    pinDistanceFeet: num(r.pinDistanceFeet),
    sgTotal: num(r.sgTotal),
    sgCategory,
    entryMethod: r.entryMethod,
  }
}

/** The caller's own session (round), or null. Every shot/summary route starts here. */
export async function loadOwnedSession(userId: string, id: string): Promise<SessionRow | null> {
  if (!UUID_RE.test(id)) return null
  const [s] = await db.select().from(sessions).where(and(eq(sessions.id, id), eq(sessions.userId, userId), isNull(sessions.deletedAt))).limit(1)
  return s ?? null
}

/** Par and yardage per hole for the tee this round used. */
export async function loadRoundHoles(session: SessionRow): Promise<HoleInput[]> {
  if (!session.teeId) return []
  const rows = await db.select().from(courseHoles).where(eq(courseHoles.teeId, session.teeId)).orderBy(asc(courseHoles.holeNumber))
  return rows.map((h) => ({ number: h.holeNumber, par: h.par, yards: h.yards }))
}

const toInput = (s: { holeNumber: number; shotNumber: number; lie: string | null; distanceYards: number | null; shotResult: string | null; pinDistanceFeet: number | null }): ShotInput =>
  s as ShotInput

/** A hole is complete when the recorded score equals strokes taken plus the replayed penalty strokes. */
function isHoleComplete(score: number | null | undefined, list: { shotResult: string | null }[]) {
  if (score == null || list.length === 0) return false
  return score === list.length + list.filter((s) => isPenaltyShot(s.shotResult)).length
}

// ARCCOS_INTEGRATION: Replace manual SG with Arccos API data when available
// See: src/server/services/arccosService.ts
function sgColumns(sg: ReturnType<typeof computeHoleShotSG>[number]) {
  const v = sg ? sg.sgTotal.toFixed(3) : null
  return {
    sgTotal: v,
    sgOffTee: sg?.category === 'off_tee' ? v : null,
    sgApproach: sg?.category === 'approach' ? v : null,
    sgAroundGreen: sg?.category === 'around_green' ? v : null,
    sgPutting: sg?.category === 'putting' ? v : null,
  }
}

async function holeScore(userId: string, sessionId: string, hole: number) {
  const [s] = await db
    .select({ score: holeSummaries.score })
    .from(holeSummaries)
    .where(and(eq(holeSummaries.userId, userId), eq(holeSummaries.sessionId, sessionId), eq(holeSummaries.holeNumber, hole)))
    .limit(1)
  return s?.score ?? null
}

/**
 * Upserts shots on one hole (matched by shot number) and recalculates SG for the whole hole.
 * `replace` also deletes stored shots that are absent from `incoming`. Existing rows are updated in place,
 * never deleted and re-inserted, so clips linked to a shot survive an edit.
 */
export async function saveHoleShots(
  userId: string,
  session: SessionRow,
  hole: HoleInput,
  incoming: Omit<ShotInputBody, 'holeNumber'>[],
  replace: boolean,
): Promise<ShotDto[]> {
  const existing = await db
    .select()
    .from(shots)
    .where(and(eq(shots.userId, userId), eq(shots.sessionId, session.id), eq(shots.holeNumber, hole.number), notDraft))
  const byNumber = new Map(existing.map((s) => [s.shotNumber ?? 0, s]))
  const incomingNumbers = new Set(incoming.map((s) => s.shotNumber))

  const merged = new Map<number, ReturnType<typeof toInput> & { id: string; club: string | null; entryMethod: string }>()
  for (const s of existing) {
    if (replace && !incomingNumbers.has(s.shotNumber ?? 0)) continue
    merged.set(s.shotNumber ?? 0, { id: s.id, holeNumber: hole.number, shotNumber: s.shotNumber ?? 0, club: s.club, lie: s.lie, distanceYards: num(s.distanceYards), shotResult: s.shotResult, pinDistanceFeet: num(s.pinDistanceFeet), entryMethod: s.entryMethod ?? 'form' })
  }
  for (const s of incoming) {
    merged.set(s.shotNumber, { id: byNumber.get(s.shotNumber)?.id ?? randomUUID(), holeNumber: hole.number, shotNumber: s.shotNumber, club: s.club ?? null, lie: s.lie, distanceYards: s.distanceYards ?? null, shotResult: s.shotResult ?? null, pinDistanceFeet: s.pinDistanceFeet ?? null, entryMethod: s.entryMethod })
  }
  const list = [...merged.values()].sort((a, b) => a.shotNumber - b.shotNumber)
  const sg = computeHoleShotSG(list, hole, isHoleComplete(await holeScore(userId, session.id, hole.number), list))

  const overridden = new Set(existing.filter((e) => e.sgSource !== 'calculated').map((e) => e.id))
  const stored = (x: (typeof list)[number], i: number) => ({
    club: x.club,
    distanceYards: x.distanceYards === null ? null : x.distanceYards.toFixed(1),
    // The 'gps' label survives a re-save only while the distance is unchanged; any edit makes it user-entered.
    distanceSource: x.distanceYards !== null && x.distanceYards === num(byNumber.get(x.shotNumber)?.distanceYards ?? null) ? byNumber.get(x.shotNumber)?.distanceSource ?? null : null,
    lie: x.lie,
    shotResult: x.shotResult,
    pinDistanceFeet: x.pinDistanceFeet === null ? null : x.pinDistanceFeet.toFixed(1),
    entryMethod: x.entryMethod as 'form' | 'voice',
    userConfirmed: true, // anything saved through here is an explicit user save, never a draft
    ...(overridden.has(x.id) ? {} : sgColumns(sg[i])),
  })
  const writes = list.map((x, i) =>
    byNumber.has(x.shotNumber)
      ? db.update(shots).set(stored(x, i)).where(and(eq(shots.id, x.id), eq(shots.userId, userId)))
      : db.insert(shots).values({ id: x.id, userId, sessionId: session.id, holeNumber: hole.number, shotNumber: x.shotNumber, sgSource: 'calculated', ...stored(x, i) }),
  )
  const removed = replace ? existing.filter((s) => !incomingNumbers.has(s.shotNumber ?? 0)) : []
  const deletes = removed.map((s) => db.delete(shots).where(and(eq(shots.id, s.id), eq(shots.userId, userId))))
  const all = [...deletes, ...writes]
  if (all.length) await db.batch(all as [(typeof all)[number], ...(typeof all)[number][]])

  const saved = await db
    .select()
    .from(shots)
    .where(and(eq(shots.userId, userId), eq(shots.sessionId, session.id), eq(shots.holeNumber, hole.number), notDraft))
    .orderBy(asc(shots.shotNumber))
  return saved.map(shotDto)
}

/** Recalculates SG for a hole's stored shots, e.g. after the hole's score changes. */
export async function recomputeHole(userId: string, session: SessionRow, hole: HoleInput): Promise<void> {
  const rows = await db
    .select()
    .from(shots)
    .where(and(eq(shots.userId, userId), eq(shots.sessionId, session.id), eq(shots.holeNumber, hole.number), notDraft))
    .orderBy(asc(shots.shotNumber))
  if (rows.length === 0) return
  const list = rows.map((s) => toInput({ holeNumber: hole.number, shotNumber: s.shotNumber ?? 0, lie: s.lie, distanceYards: num(s.distanceYards), shotResult: s.shotResult, pinDistanceFeet: num(s.pinDistanceFeet) }))
  const sg = computeHoleShotSG(list, hole, isHoleComplete(await holeScore(userId, session.id, hole.number), rows))
  const updates = rows.filter((s) => s.sgSource === 'calculated').map((s) => ({ s, i: rows.indexOf(s) })).map(({ s, i }) => db.update(shots).set(sgColumns(sg[i])).where(and(eq(shots.id, s.id), eq(shots.userId, userId))))
  if (updates.length) await db.batch(updates as [(typeof updates)[number], ...(typeof updates)[number][]])
}

export async function loadOverrides(userId: string, sessionId: string) {
  return db
    .select({ holeNumber: sessionHoleOverrides.holeNumber, type: sessionHoleOverrides.overrideType, note: sessionHoleOverrides.note })
    .from(sessionHoleOverrides)
    .where(and(eq(sessionHoleOverrides.sessionId, sessionId), eq(sessionHoleOverrides.userId, userId)))
}
export const param = (v: string | string[] | undefined) => String(Array.isArray(v) ? v[0] : v)
