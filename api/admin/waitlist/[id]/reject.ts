import { and, eq } from 'drizzle-orm'
import { db } from '../../../../src/server/db'
import { waitlist } from '../../../../src/server/db/schema'
import { withAdmin } from '../../../../src/server/middleware/auth'

export default withAdmin(async (req, res) => {
  if (req.method !== 'POST')
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  const id = Array.isArray(req.query.id) ? req.query.id[0] : req.query.id
  if (!id) return res.status(400).json({ error: 'Invalid request', code: 'VALIDATION_ERROR' })

  const rejected = await db
    .update(waitlist)
    .set({ status: 'rejected', actionedAt: new Date() })
    .where(and(eq(waitlist.id, id), eq(waitlist.status, 'pending')))
    .returning({ id: waitlist.id })
  if (rejected.length === 0)
    return res.status(409).json({ error: 'Entry not found or not pending', code: 'NOT_PENDING' })
  return res.status(200).json({ success: true })
})
