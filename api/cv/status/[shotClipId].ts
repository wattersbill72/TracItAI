import { withAuth } from '../../../src/server/middleware/auth'
import { loadOwnedShotClip } from '../../../src/server/services/cvAccess'
import { param } from '../../../src/server/services/shotService'

export default withAuth(async (req, res) => {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  const row = await loadOwnedShotClip(req.user.id, param(req.query.shotClipId))
  if (!row) return res.status(404).json({ error: 'Clip not found', code: 'NOT_FOUND' })
  return res.status(200).json({ shotClipId: row.sc.id, status: row.sc.cvProcessingStatus, error: row.sc.cvError, completedAt: row.sc.cvCompletedAt })
})
