import { and, eq } from 'drizzle-orm'
import { db } from '../../../../src/server/db'
import { shots } from '../../../../src/server/db/schema'
import { withAuth } from '../../../../src/server/middleware/auth'
import { UUID_RE } from '../../../../src/server/services/courseService'
import { loadOwnedSession, loadRoundHoles, param, recomputeHole } from '../../../../src/server/services/shotService'

export default withAuth(async (req, res) => {
  if (req.method !== 'DELETE') return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  const userId = req.user.id
  const session = await loadOwnedSession(userId, param(req.query.id))
  const shotId = param(req.query.shotId)
  if (!session || !UUID_RE.test(shotId)) return res.status(404).json({ error: 'Shot not found', code: 'NOT_FOUND' })
  const [gone] = await db
    .delete(shots)
    .where(and(eq(shots.id, shotId), eq(shots.userId, userId), eq(shots.sessionId, session.id)))
    .returning({ holeNumber: shots.holeNumber })
  if (!gone) return res.status(404).json({ error: 'Shot not found', code: 'NOT_FOUND' })
  const hole = (await loadRoundHoles(session)).find((h) => h.number === gone.holeNumber)
  if (hole) await recomputeHole(userId, session, hole)
  return res.status(200).json({ ok: true })
})
