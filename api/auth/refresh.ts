import type { VercelRequest, VercelResponse } from '@vercel/node'
import {
  AuthError,
  clearRefreshCookie,
  generateTokens,
  getRefreshCookie,
  setRefreshCookie,
} from '../../src/server/middleware/auth'
import { eq } from 'drizzle-orm'
import { db } from '../../src/server/db'
import { users } from '../../src/server/db/schema'
import { toPublicUser } from '../../src/server/services/userDto'
import { validateAndRotateRefreshToken } from '../../src/server/services/tokenService'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST')
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })

  try {
    const token = getRefreshCookie(req)
    if (!token) throw new AuthError('REFRESH_TOKEN_INVALID')
    const { userId, role } = await validateAndRotateRefreshToken(token)
    const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1)
    if (!user) throw new AuthError('REFRESH_TOKEN_INVALID')
    const { accessToken, refreshToken } = await generateTokens(userId, role)
    setRefreshCookie(res, refreshToken)
    return res.status(200).json({ accessToken, user: toPublicUser(user) })
  } catch (e) {
    if (e instanceof AuthError) {
      clearRefreshCookie(res)
      return res.status(401).json({ error: 'Session expired', code: e.code })
    }
    return res.status(500).json({ error: 'Internal error', code: 'INTERNAL_ERROR' })
  }
}
