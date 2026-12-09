import { desc } from 'drizzle-orm'
import { inviteCreateSchema } from '../../../src/lib/schemas/auth'
import { db } from '../../../src/server/db'
import { invites } from '../../../src/server/db/schema'
import { withAdmin } from '../../../src/server/middleware/auth'
import { InviteError, issueInvite } from '../../../src/server/services/inviteService'

export default withAdmin(async (req, res) => {
  if (req.method === 'GET') {
    const rows = await db.select().from(invites).orderBy(desc(invites.createdAt))
    const now = Date.now()
    return res.status(200).json({
      invites: rows.map((i) => ({
        id: i.id,
        email: i.email,
        createdAt: i.createdAt,
        expiresAt: i.expiresAt,
        usedAt: i.usedAt,
        status: i.usedAt ? 'used' : i.expiresAt.getTime() <= now ? 'expired' : 'pending',
      })),
    })
  }
  if (req.method !== 'POST')
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })

  const parsed = inviteCreateSchema.safeParse(req.body)
  if (!parsed.success)
    return res.status(400).json({ error: 'Invalid request', code: 'VALIDATION_ERROR' })
  try {
    const invite = await issueInvite({ ...parsed.data, createdBy: req.user.id })
    return res.status(201).json({ invite })
  } catch (e) {
    if (e instanceof InviteError) return res.status(e.status).json({ error: e.message, code: e.code })
    throw e
  }
})
