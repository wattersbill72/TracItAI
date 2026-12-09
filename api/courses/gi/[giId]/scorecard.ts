import { withAuth } from '../../../../src/server/middleware/auth'
import { GIUnavailableError, getScorecardCached } from '../../../../src/server/services/golfIntelligenceService'

export default withAuth(async (req, res) => {
  if (req.method !== 'GET')
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })

  const giId = Array.isArray(req.query.giId) ? req.query.giId[0] : req.query.giId
  if (!giId || giId.length > 100)
    return res.status(400).json({ error: 'Invalid course id', code: 'VALIDATION_ERROR' })

  try {
    const { scorecard, source } = await getScorecardCached(giId)
    return res.status(200).json({
      course: {
        giId,
        name: scorecard.courseName,
        city: scorecard.city,
        state: scorecard.state,
        country: scorecard.country,
        tees: scorecard.tees,
      },
      source,
    })
  } catch (e) {
    if (e instanceof GIUnavailableError)
      return res.status(503).json({ error: 'Course data is unavailable right now', code: 'GI_UNAVAILABLE' })
    throw e
  }
})
