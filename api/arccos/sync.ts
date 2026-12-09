import { z } from 'zod'
import { env } from '../../src/lib/env'
import { withAuth } from '../../src/server/middleware/auth'
import { NotImplementedError, syncRoundToSession } from '../../src/server/services/arccosService'
import { UUID_RE } from '../../src/server/services/courseService'
import { loadOwnedSession } from '../../src/server/services/shotService'

const bodySchema = z.object({ arccosRoundId: z.string().min(1).max(100), sessionId: z.string().regex(UUID_RE) })

/** Sync an Arccos round onto one of the caller's sessions. Gated off until API access exists. */
export default withAuth(async (req, res) => {
  // ARCCOS_INTEGRATION: every Arccos route starts with this gate.
  if (!env.ARCCOS_ENABLED) return res.status(503).json({ error: 'Arccos integration not yet available', code: 'ARCCOS_NOT_ENABLED' })
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  const parsed = bodySchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Invalid request', code: 'VALIDATION_ERROR' })
  if (!(await loadOwnedSession(req.user.id, parsed.data.sessionId))) return res.status(404).json({ error: 'Session not found', code: 'NOT_FOUND' })
  try {
    await syncRoundToSession(parsed.data.arccosRoundId, parsed.data.sessionId)
  } catch (e) {
    if (e instanceof NotImplementedError) return res.status(501).json({ error: 'Arccos sync is not implemented yet', code: 'NOT_IMPLEMENTED' })
    throw e
  }
  return res.status(200).json({ success: true })
})
