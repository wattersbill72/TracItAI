import { and, eq, inArray, isNull } from 'drizzle-orm'
import { gpsStartDistance } from '../../lib/autoDistance'
import { db } from '../db'
import { clips, sessions, shotClips, shots } from '../db/schema'
import { listMarks, loadCourse } from './courseService'
import { loadOwnedSession, loadRoundHoles, notDraft, recomputeHole } from './shotService'

/**
 * Fills start distance from clip GPS and the green mark for a round's confirmed shots (issue 059), then recalculates
 * strokes gained on the holes it changed. Conservative by design:
 * - only a clip linked to exactly one shot is used (GPS is the clip's start point, so a multi-shot clip is ambiguous);
 * - a user-entered distance is never replaced; a GPS-derived one is refreshed when the green mark changes.
 * Returns the number of shots updated. Never throws into the caller's flow: failures return 0.
 */
export async function applyGpsDistances(userId: string, sessionId: string, holeNumber?: number): Promise<number> {
  try {
    const session = await loadOwnedSession(userId, sessionId)
    if (!session || session.type !== 'round' || !session.courseId) return 0
    const course = await loadCourse(userId, session.courseId)
    if (!course) return 0
    const greens = new Map(
      (await listMarks(userId, course)).filter((m) => m.kind === 'green').map((m) => [m.hole, { lat: m.lat, lon: m.lon }] as const),
    )
    if (greens.size === 0) return 0

    const all = await db
      .select({ id: shots.id, hole: shots.holeNumber, clipId: shots.clipId, lie: shots.lie, distanceYards: shots.distanceYards, distanceSource: shots.distanceSource, confirmed: shots.userConfirmed, entry: shots.entryMethod })
      .from(shots)
      .where(and(eq(shots.userId, userId), eq(shots.sessionId, sessionId)))
    const links = await db
      .select({ shotId: shotClips.shotId, clipId: shotClips.clipId })
      .from(shotClips)
      .innerJoin(shots, eq(shots.id, shotClips.shotId))
      .where(and(eq(shots.userId, userId), eq(shots.sessionId, sessionId)))

    // clip -> shots it is attached to (all shots, drafts included, so an unreviewed sibling still blocks GPS)
    const byClip = new Map<string, Set<string>>()
    const add = (clipId: string | null, shotId: string) => clipId && byClip.set(clipId, (byClip.get(clipId) ?? new Set()).add(shotId))
    for (const s of all) add(s.clipId, s.id)
    for (const l of links) add(l.clipId, l.shotId)
    const clipOf = new Map<string, string>()
    for (const [clipId, ids] of byClip) if (ids.size === 1) clipOf.set([...ids][0], clipId)

    const clipIds = [...new Set(clipOf.values())]
    if (clipIds.length === 0) return 0
    const gps = new Map(
      (await db.select().from(clips).where(and(eq(clips.userId, userId), inArray(clips.id, clipIds)))).map((c) => [c.id, c] as const),
    )

    const draftOk = new Set(
      (await db.select({ id: shots.id }).from(shots).where(and(eq(shots.userId, userId), eq(shots.sessionId, sessionId), notDraft))).map((r) => r.id),
    )
    const changed = new Set<number>()
    for (const s of all) {
      if (!draftOk.has(s.id) || s.hole === null || (holeNumber !== undefined && s.hole !== holeNumber)) continue
      const clipId = clipOf.get(s.id)
      const c = clipId ? gps.get(clipId) : undefined
      const yards = gpsStartDistance(
        c && c.gpsLat !== null && c.gpsLon !== null ? { lat: c.gpsLat, lon: c.gpsLon, dop: c.gpsDop, fix: c.gpsFix } : null,
        greens.get(s.hole) ?? null,
        { lie: s.lie, distanceYards: s.distanceYards === null ? null : Number(s.distanceYards), distanceSource: s.distanceSource },
      )
      if (yards === null || (s.distanceYards !== null && Number(s.distanceYards) === yards)) continue
      await db.update(shots).set({ distanceYards: yards.toFixed(1), distanceSource: 'gps' }).where(and(eq(shots.id, s.id), eq(shots.userId, userId)))
      changed.add(s.hole)
    }
    if (changed.size === 0) return 0
    const holes = await loadRoundHoles(session)
    for (const n of changed) {
      const hole = holes.find((h) => h.number === n)
      if (hole) await recomputeHole(userId, session, hole)
    }
    return changed.size
  } catch {
    return 0
  }
}

/** Re-applies GPS distances on every round the user has played on this course (after a green mark changes). */
export async function applyGpsDistancesForCourse(userId: string, courseId: string, holeNumber: number): Promise<void> {
  const rows = await db.select({ id: sessions.id }).from(sessions).where(and(eq(sessions.userId, userId), eq(sessions.courseId, courseId), isNull(sessions.deletedAt)))
  for (const r of rows) await applyGpsDistances(userId, r.id, holeNumber)
}
