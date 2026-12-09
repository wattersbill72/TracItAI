import { withAuth } from '../../src/server/middleware/auth'
import { parseFilter, parseRange } from '../../src/server/services/trendsMath'
import { sgTrend } from '../../src/server/services/trendsService'

export default withAuth(async (req, res) => {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  return res.status(200).json({ data: await sgTrend(req.user.id, parseRange(req.query.range, '90'), parseFilter(req.query)) })
})
