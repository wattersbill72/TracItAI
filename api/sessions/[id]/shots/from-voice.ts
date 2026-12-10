import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { shotInputSchema } from '../../../../src/lib/schemas/shot'
import { db } from '../../../../src/server/db'
import { shots } from '../../../../src/server/db/schema'
import { withAuth } from '../../../../src/server/middleware/auth'
import { loadOwnedClip } from '../../../../src/server/services/clipService'
import { loadOwnedSession, loadRoundHoles, param, saveHoleShots } from '../../../../src/server/services/shotService'
import { applyGpsDistances } from '../../../../src/server/services/gpsDistanceService'

const bodySchema = shotInputSchema.omit({ entryMethod: true }).extend({
  clipId: z.string().uuid(),
  swingThoughts: z.string().trim().max(300).nullish(),
  voiceTranscript: z.string().max(5000).nullish(),
})

/** Saves a confirmed shot built from a clip's spoken data (entry_method = voice). */
export default withAuth(async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  const userId = req.user.id
  const session = await loadOwnedSession(userId, param(req.query.id))
  if (!session) return res.status(404).json({ error: 'Session not found', code: 'NOT_FOUND' })
  const parsed = bodySchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Invalid shot', code: 'VALIDATION_ERROR' })
  const { clipId, swingThoughts, voiceTranscript, holeNumber, ...shot } = parsed.data
  const clip = await loadOwnedClip(userId, clipId)
  if (!clip) return res.status(404).json({ error: 'Clip not found', code: 'NOT_FOUND' })
  const hole = (await loadRoundHoles(session)).find((h) => h.number === holeNumber)
  if (!hole) return res.status(404).json({ error: 'Hole not found', code: 'NOT_FOUND' })

  const saved = await saveHoleShots(userId, session, hole, [{ ...shot, entryMethod: 'voice' }], false)
  await applyGpsDistances(userId, session.id, hole.number)
  const row = saved.find((s) => s.shotNumber === shot.shotNumber)
  if (!row) return res.status(500).json({ error: 'Shot was not saved', code: 'INTERNAL_ERROR' })
  await db
    .update(shots)
    .set({ clipId, swingThoughts: swingThoughts || null, voiceTranscript: voiceTranscript || null })
    .where(and(eq(shots.id, row.id), eq(shots.userId, userId)))
  return res.status(201).json({ shot: row })
})
