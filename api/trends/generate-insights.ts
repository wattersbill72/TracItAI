import { withAuth } from '../../src/server/middleware/auth'
import { generateInsights } from '../../src/server/services/patternService'

/** Recompute the caller's pattern cards on demand. Scoped to the caller; the daily cron covers every user. */
export default withAuth(async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  return res.status(200).json({ generated: await generateInsights(req.user.id) })
})
