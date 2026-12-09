import { and, eq, isNull } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../../src/server/db'
import { clarificationQueue, clips, shotClips, shots } from '../../../src/server/db/schema'
import { withAuth } from '../../../src/server/middleware/auth'
import { UUID_RE } from '../../../src/server/services/courseService'
import { param } from '../../../src/server/services/shotService'

const bodySchema = z.object({
  cameraAngle: z.enum(['dtl', 'face_on', 'discard']),
  holeNumber: z.number().int().min(1).max(18).nullable(),
  learnFromThis: z.boolean(),
})

/** Resolves one clarification entry: sets the clip's angle and hole, links it to its shots, and records the answer for learning. */
export default withAuth(async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  const userId = req.user.id
  const id = param(req.query.id)
  const parsed = bodySchema.safeParse(req.body)
  if (!UUID_RE.test(id)) return res.status(404).json({ error: 'Not found', code: 'NOT_FOUND' })
  if (!parsed.success) return res.status(400).json({ error: 'Invalid resolution', code: 'VALIDATION_ERROR' })
  const d = parsed.data

  const [entry] = await db
    .select()
    .from(clarificationQueue)
    .where(and(eq(clarificationQueue.id, id), eq(clarificationQueue.userId, userId), isNull(clarificationQueue.resolvedAt)))
    .limit(1)
  if (!entry) return res.status(404).json({ error: 'Not found', code: 'NOT_FOUND' })

  const resolve = db
    .update(clarificationQueue)
    .set({ resolvedAt: new Date(), resolution: { cameraAngle: d.cameraAngle, holeNumber: d.holeNumber }, learnFromResolution: d.learnFromThis })
    .where(and(eq(clarificationQueue.id, id), eq(clarificationQueue.userId, userId)))

  if (d.cameraAngle === 'discard') {
    await db.batch([
      resolve,
      db.update(clips).set({ processingStatus: 'failed', processingError: 'Discarded by user' }).where(and(eq(clips.id, entry.clipId), eq(clips.userId, userId))),
    ])
    return res.status(200).json({ shotClip: null })
  }

  const clipShots = await db.select({ id: shots.id }).from(shots).where(and(eq(shots.clipId, entry.clipId), eq(shots.userId, userId)))
  const link = clipShots.length
    ? [db.delete(shotClips).where(and(eq(shotClips.clipId, entry.clipId))), db.insert(shotClips).values(clipShots.map((s) => ({ shotId: s.id, clipId: entry.clipId })))]
    : []
  await db.batch([
    resolve,
    db.update(clips).set({ cameraAngle: d.cameraAngle, angleConfidence: '1.000', holeNumber: d.holeNumber }).where(and(eq(clips.id, entry.clipId), eq(clips.userId, userId))),
    ...link,
  ] as unknown as Parameters<typeof db.batch>[0])
  const [shotClip] = await db.select().from(shotClips).where(eq(shotClips.clipId, entry.clipId)).limit(1)
  return res.status(200).json({ shotClip: shotClip ?? null })
})
