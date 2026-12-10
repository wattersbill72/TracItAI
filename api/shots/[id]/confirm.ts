import { and, eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { LIES, SHOT_RESULTS } from '../../../src/lib/schemas/shot'
import { CLUBS } from '../../../src/lib/clubs'
import { db } from '../../../src/server/db'
import { shotTags, shots } from '../../../src/server/db/schema'
import { categoryOf, normalizeTagKey } from '../../../src/lib/tags'
import { withAuth } from '../../../src/server/middleware/auth'
import { UUID_RE } from '../../../src/server/services/courseService'
import { applyGpsDistances } from '../../../src/server/services/gpsDistanceService'
import { loadOwnedSession, loadRoundHoles, notDraft, param, recomputeHole, shotDto } from '../../../src/server/services/shotService'

const bodySchema = z.object({
  action: z.enum(['confirm', 'discard']),
  holeNumber: z.number().int().min(1).max(18).nullish(),
  shotNumber: z.number().int().min(1).max(20).nullish(),
  club: z.enum(CLUBS as [string, ...string[]]).nullish(),
  distanceYards: z.number().min(0).max(700).nullish(),
  lie: z.enum(LIES).nullish(),
  shotResult: z.enum(SHOT_RESULTS).nullish(),
  pinDistanceFeet: z.number().min(0).max(300).nullish(),
  /** Replace a form-entered shot at the same hole and shot number. Form entry wins unless the user says so. */
  overwrite: z.boolean().optional(),
})

/** Confirms (optionally with edits) or discards one voice draft. */
export default withAuth(async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  const userId = req.user.id
  const id = param(req.query.id)
  const parsed = bodySchema.safeParse(req.body)
  if (!UUID_RE.test(id)) return res.status(404).json({ error: 'Shot not found', code: 'NOT_FOUND' })
  if (!parsed.success) return res.status(400).json({ error: 'Invalid request', code: 'VALIDATION_ERROR' })
  const d = parsed.data

  const [draft] = await db.select().from(shots).where(and(eq(shots.id, id), eq(shots.userId, userId), eq(shots.entryMethod, 'voice'))).limit(1)
  if (!draft) return res.status(404).json({ error: 'Shot not found', code: 'NOT_FOUND' })

  if (d.action === 'discard') {
    await db.delete(shots).where(and(eq(shots.id, id), eq(shots.userId, userId)))
    return res.status(200).json({ shot: null })
  }

  const owner = await loadOwnedSession(userId, draft.sessionId)
  if (owner && owner.type !== 'round') {
    // Practice shots have no hole or SG: confirming keeps the spoken data, numbering the shot if it has no number.
    const next = draft.shotNumber ?? ((await db.select({ n: sql<number>`coalesce(max(${shots.shotNumber}), 0)::int` }).from(shots).where(and(eq(shots.userId, userId), eq(shots.sessionId, owner.id))))[0]?.n ?? 0) + 1
    await db
      .update(shots)
      .set({ shotNumber: next, club: d.club ?? draft.club, userConfirmed: true, ...(draft.swingThoughts && !draft.notes ? { notes: draft.swingThoughts.slice(0, 280) } : {}) })
      .where(and(eq(shots.id, id), eq(shots.userId, userId)))
    const [saved] = await db.select().from(shots).where(and(eq(shots.id, id), eq(shots.userId, userId))).limit(1)
    return res.status(200).json({ shot: shotDto(saved) })
  }

  const holeNumber = d.holeNumber ?? draft.holeNumber
  const shotNumber = d.shotNumber ?? draft.shotNumber
  if (!holeNumber || !shotNumber) return res.status(400).json({ error: 'Hole and shot number are required', code: 'VALIDATION_ERROR' })
  const session = await loadOwnedSession(userId, draft.sessionId)
  const hole = session && (await loadRoundHoles(session)).find((h) => h.number === holeNumber)
  if (!session || !hole) return res.status(400).json({ error: 'Hole not found on this course', code: 'VALIDATION_ERROR' })

  const [clash] = await db
    .select()
    .from(shots)
    .where(and(eq(shots.userId, userId), eq(shots.sessionId, session.id), eq(shots.holeNumber, holeNumber), eq(shots.shotNumber, shotNumber), sql`${shots.id} <> ${id}`, notDraft))
    .limit(1)
  if (clash && !d.overwrite) return res.status(409).json({ error: 'A shot is already saved at this hole and shot number', code: 'SHOT_CONFLICT', existing: shotDto(clash) })
  if (clash) await db.delete(shots).where(and(eq(shots.id, clash.id), eq(shots.userId, userId)))

  const pick = <K extends keyof typeof d>(k: K) => (k in d && d[k] !== undefined ? d[k] : undefined)
  await db
    .update(shots)
    .set({
      holeNumber,
      shotNumber,
      club: pick('club') ?? draft.club,
      distanceYards: pick('distanceYards') === undefined ? draft.distanceYards : d.distanceYards === null ? null : (d.distanceYards as number).toFixed(1),
      lie: pick('lie') ?? draft.lie,
      shotResult: pick('shotResult') ?? draft.shotResult,
      pinDistanceFeet: pick('pinDistanceFeet') === undefined ? draft.pinDistanceFeet : d.pinDistanceFeet === null ? null : (d.pinDistanceFeet as number).toFixed(1),
      userConfirmed: true,
    })
    .where(and(eq(shots.id, id), eq(shots.userId, userId)))
  // Spoken conditions become tags; spoken swing thoughts become the note if there is none yet.
  const conditions = Array.isArray(draft.conditions) ? (draft.conditions as unknown[]).filter((c): c is string => typeof c === 'string') : []
  const keys = [...new Set(conditions.map(normalizeTagKey).filter(Boolean))]
  if (keys.length) {
    await db.insert(shotTags).values(
      keys.map((k) => ({ shotId: id, tagCategory: categoryOf(k) ?? 'situation', tagKey: k, tagValue: k.replace(/_/g, ' '), source: 'auto_nova' as const, confidence: draft.confidence, userConfirmed: true })),
    )
  }
  if (draft.swingThoughts && !draft.notes) await db.update(shots).set({ notes: draft.swingThoughts.slice(0, 280) }).where(and(eq(shots.id, id), eq(shots.userId, userId)))
  await recomputeHole(userId, session, hole)
  await applyGpsDistances(userId, session.id, holeNumber)
  const [saved] = await db.select().from(shots).where(and(eq(shots.id, id), eq(shots.userId, userId))).limit(1)
  return res.status(200).json({ shot: shotDto(saved) })
})
