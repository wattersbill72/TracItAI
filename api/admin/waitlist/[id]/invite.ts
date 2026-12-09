import { eq } from 'drizzle-orm'
import { db } from '../../../../src/server/db'
import { waitlist } from '../../../../src/server/db/schema'
import { withAdmin } from '../../../../src/server/middleware/auth'
import { InviteError, issueInvite } from '../../../../src/server/services/inviteService'

export default withAdmin(async (req, res) => {
  if (req.method !== 'POST')
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  const id = Array.isArray(req.query.id) ? req.query.id[0] : req.query.id
  if (!id) return res.status(400).json({ error: 'Invalid request', code: 'VALIDATION_ERROR' })

  const [entry] = await db.select().from(waitlist).where(eq(waitlist.id, id)).limit(1)
  if (!entry) return res.status(404).json({ error: 'Entry not found', code: 'NOT_FOUND' })
  if (entry.status !== 'pending')
    return res.status(409).json({ error: 'Entry is not pending', code: 'NOT_PENDING' })
  try {
    const invite = await issueInvite({ email: entry.email, name: entry.name, createdBy: req.user.id })
    return res.status(201).json({ invite })
  } catch (e) {
    if (e instanceof InviteError) return res.status(e.status).json({ error: e.message, code: e.code })
    throw e
  }
})
