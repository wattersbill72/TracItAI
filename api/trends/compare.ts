import { withAuth } from '../../src/server/middleware/auth'
import { compareClub, comparableClubs } from '../../src/server/services/comparisonService'

/** GET /api/trends/compare lists clubs with both range and course shots; ?club= returns one comparison. */
export default withAuth(async (req, res) => {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  const raw = Array.isArray(req.query.club) ? req.query.club[0] : req.query.club
  if (raw === undefined) return res.status(200).json({ clubs: await comparableClubs(req.user.id) })
  if (!raw || raw.length > 30) return res.status(400).json({ error: 'Invalid club', code: 'VALIDATION_ERROR' })
  const c = await compareClub(req.user.id, raw)
  if (!c) return res.status(404).json({ error: 'No range and course shots for this club', code: 'NOT_FOUND' })
  return res.status(200).json({ comparison: c })
})
