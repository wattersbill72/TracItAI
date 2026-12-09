import type { VercelRequest, VercelResponse } from '@vercel/node'
import bcrypt from 'bcryptjs'
import { and, eq, gt, isNull } from 'drizzle-orm'
import { registerSchema } from '../../src/lib/schemas/auth'
import { db } from '../../src/server/db'
import { invites, users } from '../../src/server/db/schema'
import { generateTokens, setRefreshCookie } from '../../src/server/middleware/auth'
import { sha256Hex } from '../../src/server/services/tokenService'
import { toPublicUser } from '../../src/server/services/userDto'

const INVALID = { error: 'Invite expired or already used', code: 'INVITE_INVALID' }

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST')
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })

  const parsed = registerSchema.safeParse(req.body)
  if (!parsed.success) {
    const passwordBad = parsed.error.issues.some((i) => i.path[0] === 'password')
    return res.status(400).json({
      error: passwordBad ? 'Password must be 8+ characters with 1 uppercase letter and 1 number' : 'Invalid request',
      code: 'VALIDATION_ERROR',
    })
  }
  const { token, name, password } = parsed.data

  try {
    // Claim the invite first so it cannot be used twice.
    const [invite] = await db
      .update(invites)
      .set({ usedAt: new Date() })
      .where(
        and(eq(invites.tokenHash, sha256Hex(token)), isNull(invites.usedAt), gt(invites.expiresAt, new Date())),
      )
      .returning({ id: invites.id, email: invites.email })
    if (!invite) return res.status(400).json(INVALID)

    const email = invite.email.toLowerCase()
    const [user] = await db
      .insert(users)
      .values({ email, name, passwordHash: await bcrypt.hash(password, 12) })
      .onConflictDoNothing()
      .returning({ id: users.id, name: users.name, email: users.email, role: users.role })
    if (!user) {
      await db.update(invites).set({ usedAt: null }).where(eq(invites.id, invite.id))
      return res.status(400).json({ error: 'An account with that email already exists', code: 'EMAIL_TAKEN' })
    }

    const { accessToken, refreshToken } = await generateTokens(user.id, user.role)
    setRefreshCookie(res, refreshToken)
    return res.status(201).json({ accessToken, user: toPublicUser(user) })
  } catch {
    return res.status(500).json({ error: 'Internal error', code: 'INTERNAL_ERROR' })
  }
}
