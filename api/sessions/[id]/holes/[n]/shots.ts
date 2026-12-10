import { holeShotsSchema } from '../../../../../src/lib/schemas/shot'
import { withAuth } from '../../../../../src/server/middleware/auth'
import { loadOwnedSession, loadRoundHoles, param, saveHoleShots } from '../../../../../src/server/services/shotService'
import { applyGpsDistances } from '../../../../../src/server/services/gpsDistanceService'

/** Replaces the shot list for one hole: matched by shot number, extras deleted. */
export default withAuth(async (req, res) => {
  if (req.method !== 'PUT') return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  const userId = req.user.id
  const session = await loadOwnedSession(userId, param(req.query.id))
  if (!session) return res.status(404).json({ error: 'Session not found', code: 'NOT_FOUND' })
  const parsed = holeShotsSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Invalid shots', code: 'VALIDATION_ERROR' })
  const n = Number(param(req.query.n))
  const hole = (await loadRoundHoles(session)).find((h) => h.number === n)
  if (!Number.isInteger(n) || !hole) return res.status(404).json({ error: 'Hole not found', code: 'NOT_FOUND' })
  const saved = await saveHoleShots(userId, session, hole, parsed.data.shots, true)
  await applyGpsDistances(userId, session.id, hole.number)
  return res.status(200).json({ shots: saved })
})
