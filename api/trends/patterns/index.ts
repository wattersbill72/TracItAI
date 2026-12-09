import { withAuth } from '../../../src/server/middleware/auth'
import { listPatterns } from '../../../src/server/services/patternService'

export default withAuth(async (req, res) => {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  return res.status(200).json(await listPatterns(req.user.id))
})
