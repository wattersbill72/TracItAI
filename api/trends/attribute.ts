import { withAuth } from '../../src/server/middleware/auth'
import { parseFilter, parseRange } from '../../src/server/services/trendsMath'
import { attributeTrend } from '../../src/server/services/trendsService'

export default withAuth(async (req, res) => {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  const key = String(Array.isArray(req.query.key) ? req.query.key[0] : req.query.key ?? '')
  if (!/^[a-z0-9_]{1,60}$/.test(key)) return res.status(400).json({ error: 'A tag key is required', code: 'VALIDATION_ERROR' })
  return res.status(200).json({ data: await attributeTrend(req.user.id, key, parseRange(req.query.range), parseFilter(req.query)) })
})
