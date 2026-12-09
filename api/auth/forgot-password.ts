import type { VercelRequest, VercelResponse } from '@vercel/node'
import { and, eq, isNull } from 'drizzle-orm'
import { forgotPasswordSchema } from '../../src/lib/schemas/auth'
import { env } from '../../src/lib/env'
import { db } from '../../src/server/db'
import { passwordResetTokens, users } from '../../src/server/db/schema'
import { sendPasswordResetEmail } from '../../src/server/services/emailService'
import { clientIp, isRateLimited, rateLimitKey, recordFailure } from '../../src/server/services/rateLimit'
import { generateOpaqueToken, sha256Hex } from '../../src/server/services/tokenService'

const RESET_TTL_MS = 60 * 60 * 1000
const SUCCESS = {
  success: true,
  message: 'If that email is registered, you will receive a reset link.',
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST')
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })

  const key = rateLimitKey(clientIp(req), 'forgot')
  if (isRateLimited(key))
    return res.status(429).json({ error: 'Too many attempts. Try again later.', code: 'RATE_LIMITED' })
  recordFailure(key)

  const parsed = forgotPasswordSchema.safeParse(req.body)
  if (!parsed.success)
    return res.status(400).json({ error: 'Invalid email address', code: 'VALIDATION_ERROR' })

  try {
    const email = parsed.data.email.trim().toLowerCase()
    const [user] = await db
      .select({ id: users.id, name: users.name, isActive: users.isActive })
      .from(users)
      .where(eq(users.email, email))
      .limit(1)

    if (user?.isActive) {
      await db
        .update(passwordResetTokens)
        .set({ usedAt: new Date() })
        .where(and(eq(passwordResetTokens.userId, user.id), isNull(passwordResetTokens.usedAt)))
      const token = generateOpaqueToken()
      await db.insert(passwordResetTokens).values({
        userId: user.id,
        tokenHash: sha256Hex(token),
        expiresAt: new Date(Date.now() + RESET_TTL_MS),
      })
      await sendPasswordResetEmail(email, user.name, `${env.APP_URL}/reset-password/${token}`).catch(() => {})
    }
    return res.status(200).json(SUCCESS)
  } catch {
    return res.status(500).json({ error: 'Internal error', code: 'INTERNAL_ERROR' })
  }
}
