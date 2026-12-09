import { withAuth } from '../../../src/server/middleware/auth'
import { dismissPattern } from '../../../src/server/services/patternService'
import { UUID_RE } from '../../../src/server/services/courseService'
import { param } from '../../../src/server/services/shotService'
import { recordEvent } from '../../../src/server/services/telemetryService'

export default withAuth(async (req, res) => {
  if (req.method !== 'DELETE') return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  const id = param(req.query.id)
  if (!UUID_RE.test(id)) return res.status(404).json({ error: 'Pattern not found', code: 'NOT_FOUND' })
  if (!(await dismissPattern(req.user.id, id))) return res.status(404).json({ error: 'Pattern not found', code: 'NOT_FOUND' })
  await recordEvent({ eventType: 'pattern.dismissed', userId: req.user.id, properties: {} })
  return res.status(200).json({ success: true })
})
