import { withAdmin } from '../../../../src/server/middleware/auth'
import { InviteError, resendInvite } from '../../../../src/server/services/inviteService'

export default withAdmin(async (req, res) => {
  if (req.method !== 'POST')
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  const id = Array.isArray(req.query.id) ? req.query.id[0] : req.query.id
  if (!id) return res.status(400).json({ error: 'Invalid request', code: 'VALIDATION_ERROR' })
  try {
    return res.status(200).json({ invite: await resendInvite(id) })
  } catch (e) {
    if (e instanceof InviteError) return res.status(e.status).json({ error: e.message, code: e.code })
    throw e
  }
})
