import { withAuth } from '../../src/server/middleware/auth'
import {
  GIUnavailableError,
  localGiIds,
  searchCourses,
} from '../../src/server/services/golfIntelligenceService'
import { isRateLimited, rateLimitKey, recordFailure } from '../../src/server/services/rateLimit'

const LIMIT = { max: 10, windowMs: 60_000 }

export default withAuth(async (req, res) => {
  if (req.method !== 'GET')
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })

  const q = String(Array.isArray(req.query.q) ? req.query.q[0] : req.query.q ?? '').trim()
  const stateRaw = Array.isArray(req.query.state) ? req.query.state[0] : req.query.state
  const state = stateRaw?.trim().slice(0, 40) || undefined
  if (q.length < 3)
    return res.status(400).json({ error: 'Enter at least 3 characters', code: 'VALIDATION_ERROR' })
  if (q.length > 100) return res.status(400).json({ error: 'Search is too long', code: 'VALIDATION_ERROR' })

  const key = rateLimitKey(req.user.id, 'gisearch')
  if (isRateLimited(key, Date.now(), LIMIT))
    return res.status(429).json({ error: 'Too many searches. Try again in a minute.', code: 'RATE_LIMITED' })
  recordFailure(key, Date.now(), LIMIT.windowMs)

  try {
    const results = await searchCourses(q, state)
    const local = await localGiIds(results.map((r) => r.id), req.user.id)
    return res.status(200).json({
      courses: results.map((r) => ({
        giId: r.id,
        name: r.name,
        city: r.city,
        state: r.state,
        country: r.country,
        totalHoles: r.totalHoles,
        cachedLocally: local.has(r.id),
      })),
    })
  } catch (e) {
    if (e instanceof GIUnavailableError)
      return res.status(503).json({ error: 'Course search is unavailable right now', code: 'GI_UNAVAILABLE' })
    throw e
  }
})
