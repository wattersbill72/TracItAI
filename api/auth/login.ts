import type { VercelRequest, VercelResponse } from '@vercel/node'
import bcrypt from 'bcryptjs'
import { eq } from 'drizzle-orm'
import { loginSchema } from '../../src/lib/schemas/auth'
import { db } from '../../src/server/db'
import { users } from '../../src/server/db/schema'
import { generateTokens, setRefreshCookie } from '../../src/server/middleware/auth'
import { toPublicUser } from '../../src/server/services/userDto'
import { deviceTypeFromUserAgent, recordEvent } from '../../src/server/services/telemetryService'
import { clientIp, isRateLimited, rateLimitKey, recordFailure } from '../../src/server/services/rateLimit'

// Valid bcrypt hash of a random value; compared against when the email is unknown to equalize timing.
const DUMMY_HASH = '$2a$12$aGlUUJtWIu6O4/RTy0avtu2U.R.h3Bz3ESKhQgyReqbvlKOj6/.oa'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST')
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })

  const key = rateLimitKey(clientIp(req))
  if (isRateLimited(key))
    return res
      .status(429)
      .json({ error: 'Too many attempts. Try again in 15 minutes.', code: 'RATE_LIMITED' })

  const parsed = loginSchema.safeParse(req.body)
  if (!parsed.success)
    return res.status(400).json({ error: 'Invalid request', code: 'VALIDATION_ERROR' })

  try {
    const email = parsed.data.email.trim().toLowerCase()
    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1)
    const passwordOk = await bcrypt.compare(parsed.data.password, user?.passwordHash ?? DUMMY_HASH)

    if (!user || !passwordOk || !user.isActive) {
      recordFailure(key)
      await recordEvent({ eventType: 'auth.login_failed', deviceType: deviceTypeFromUserAgent(req.headers['user-agent']) })
      return res.status(401).json({ error: 'Invalid credentials', code: 'INVALID_CREDENTIALS' })
    }

    const { accessToken, refreshToken } = await generateTokens(user.id, user.role)
    setRefreshCookie(res, refreshToken)
    await recordEvent({ eventType: 'auth.login', userId: user.id, deviceType: deviceTypeFromUserAgent(req.headers['user-agent']) })
    return res
      .status(200)
      .json({ accessToken, user: toPublicUser(user) })
  } catch {
    return res.status(500).json({ error: 'Internal error', code: 'INTERNAL_ERROR' })
  }
}
