import { env } from '../../src/lib/env'
import { withAdmin } from '../../src/server/middleware/auth'

/** Arccos integration status for the admin console. */
export default withAdmin(async (req, res) => {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  // ARCCOS_INTEGRATION: report "Connected" here once arccosService is implemented and the flag is on.
  return res.status(200).json({ enabled: env.ARCCOS_ENABLED, status: env.ARCCOS_ENABLED ? 'Enabled, not implemented' : 'Pending API Access' })
})
