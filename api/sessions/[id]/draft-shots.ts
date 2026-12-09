import { withAuth } from '../../../src/server/middleware/auth'
import { loadDrafts } from '../../../src/server/services/draftService'
import { loadOwnedSession, param } from '../../../src/server/services/shotService'

export default withAuth(async (req, res) => {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  const session = await loadOwnedSession(req.user.id, param(req.query.id))
  if (!session) return res.status(404).json({ error: 'Session not found', code: 'NOT_FOUND' })
  return res.status(200).json({ drafts: await loadDrafts(req.user.id, session.id) })
})
