import { shotInputSchema } from '../../../../src/lib/schemas/shot'
import { withAuth } from '../../../../src/server/middleware/auth'
import { loadOwnedSession, loadRoundHoles, param, saveHoleShots } from '../../../../src/server/services/shotService'
import { applyGpsDistances } from '../../../../src/server/services/gpsDistanceService'

export default withAuth(async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  const userId = req.user.id
  const session = await loadOwnedSession(userId, param(req.query.id))
  if (!session) return res.status(404).json({ error: 'Session not found', code: 'NOT_FOUND' })
  const parsed = shotInputSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Invalid shot', code: 'VALIDATION_ERROR' })
  const { holeNumber, ...shot } = parsed.data
  const hole = (await loadRoundHoles(session)).find((h) => h.number === holeNumber)
  if (!hole) return res.status(404).json({ error: 'Hole not found', code: 'NOT_FOUND' })
  const saved = await saveHoleShots(userId, session, hole, [shot], false)
  await applyGpsDistances(userId, session.id, hole.number)
  return res.status(201).json({ shot: saved.find((s) => s.shotNumber === shot.shotNumber) })
})
