import { desc } from 'drizzle-orm'
import { db } from '../../../src/server/db'
import { waitlist } from '../../../src/server/db/schema'
import { withAdmin } from '../../../src/server/middleware/auth'

export default withAdmin(async (req, res) => {
  if (req.method !== 'GET')
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  const entries = await db.select().from(waitlist).orderBy(desc(waitlist.createdAt))
  return res.status(200).json({ entries })
})
