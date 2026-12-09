import { withAuth } from '../../../src/server/middleware/auth'
import { clipDto, loadOwnedClip } from '../../../src/server/services/clipService'
import { param } from '../../../src/server/services/shotService'

export default withAuth(async (req, res) => {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  const clip = await loadOwnedClip(req.user.id, param(req.query.id))
  if (!clip) return res.status(404).json({ error: 'Clip not found', code: 'NOT_FOUND' })
  return res.status(200).json({ clip: clipDto(clip) })
})
