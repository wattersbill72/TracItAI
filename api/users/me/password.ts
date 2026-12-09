import bcrypt from 'bcryptjs'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { passwordSchema } from '../../../src/lib/schemas/auth'
import { db } from '../../../src/server/db'
import { users } from '../../../src/server/db/schema'
import { generateTokens, setRefreshCookie, withAuth } from '../../../src/server/middleware/auth'
import { isRateLimited, rateLimitKey, recordFailure } from '../../../src/server/services/rateLimit'
import { revokeAllUserTokens } from '../../../src/server/services/tokenService'

const bodySchema = z.object({ currentPassword: z.string().min(1), newPassword: passwordSchema })

export default withAuth(async (req, res) => {
  if (req.method !== 'PUT')
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })

  const key = rateLimitKey(req.user.id, 'pwchange')
  if (isRateLimited(key))
    return res.status(429).json({ error: 'Too many attempts. Try again later.', code: 'RATE_LIMITED' })

  const parsed = bodySchema.safeParse(req.body)
  if (!parsed.success) {
    const newBad = parsed.error.issues.some((i) => i.path[0] === 'newPassword')
    return res.status(400).json({
      error: newBad ? 'Password must be 8+ characters with 1 uppercase letter and 1 number' : 'Invalid request',
      code: 'VALIDATION_ERROR',
    })
  }

  const [user] = await db
    .select({ id: users.id, role: users.role, passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.id, req.user.id))
    .limit(1)
  if (!user) return res.status(404).json({ error: 'User not found', code: 'NOT_FOUND' })

  if (!(await bcrypt.compare(parsed.data.currentPassword, user.passwordHash))) {
    recordFailure(key)
    return res.status(400).json({ error: 'Current password incorrect', code: 'INVALID_PASSWORD' })
  }

  await db
    .update(users)
    .set({ passwordHash: await bcrypt.hash(parsed.data.newPassword, 12), updatedAt: new Date() })
    .where(eq(users.id, user.id))

  // The refresh cookie is not sent to this path, so end all sessions and re-issue one for this device.
  await revokeAllUserTokens(user.id)
  const { accessToken, refreshToken } = await generateTokens(user.id, user.role)
  setRefreshCookie(res, refreshToken)
  return res.status(200).json({ success: true, accessToken })
})
