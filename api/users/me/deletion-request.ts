import { and, eq } from 'drizzle-orm'
import { db } from '../../../src/server/db'
import { users } from '../../../src/server/db/schema'
import { withAuth } from '../../../src/server/middleware/auth'
import { sendDeletionRequestEmail } from '../../../src/server/services/emailService'
import { isRateLimited, rateLimitKey, recordFailure } from '../../../src/server/services/rateLimit'
import { recordEvent } from '../../../src/server/services/telemetryService'

const LIMIT = { max: 3, windowMs: 60 * 60 * 1000 }

export default withAuth(async (req, res) => {
  if (req.method !== 'POST')
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })

  const key = rateLimitKey(req.user.id, 'deletion')
  if (isRateLimited(key, Date.now(), LIMIT))
    return res.status(429).json({ error: 'Request already submitted. Try again later.', code: 'RATE_LIMITED' })
  recordFailure(key, Date.now(), LIMIT.windowMs)

  const [user] = await db
    .select({ id: users.id, name: users.name, email: users.email })
    .from(users)
    .where(eq(users.id, req.user.id))
    .limit(1)
  if (!user) return res.status(404).json({ error: 'User not found', code: 'NOT_FOUND' })

  const admins = await db
    .select({ email: users.email })
    .from(users)
    .where(and(eq(users.role, 'admin'), eq(users.isActive, true)))
  await Promise.allSettled(admins.map((a) => sendDeletionRequestEmail(a.email, user)))
  await recordEvent({ eventType: 'account.deletion_requested', userId: user.id })
  return res.status(202).json({ success: true })
})
