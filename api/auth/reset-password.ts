import type { VercelRequest, VercelResponse } from '@vercel/node'
import bcrypt from 'bcryptjs'
import { and, eq, gt, isNull } from 'drizzle-orm'
import { resetPasswordSchema } from '../../src/lib/schemas/auth'
import { db } from '../../src/server/db'
import { passwordResetTokens, users } from '../../src/server/db/schema'
import { revokeAllUserTokens, sha256Hex } from '../../src/server/services/tokenService'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST')
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })

  const parsed = resetPasswordSchema.safeParse(req.body)
  if (!parsed.success) {
    const passwordBad = parsed.error.issues.some((i) => i.path[0] === 'password')
    return res.status(400).json({
      error: passwordBad ? 'Password must be 8+ characters with 1 uppercase letter and 1 number' : 'Invalid request',
      code: 'VALIDATION_ERROR',
    })
  }

  try {
    const [row] = await db
      .update(passwordResetTokens)
      .set({ usedAt: new Date() })
      .where(
        and(
          eq(passwordResetTokens.tokenHash, sha256Hex(parsed.data.token)),
          isNull(passwordResetTokens.usedAt),
          gt(passwordResetTokens.expiresAt, new Date()),
        ),
      )
      .returning({ userId: passwordResetTokens.userId })
    if (!row)
      return res.status(400).json({ error: 'Reset link expired or already used', code: 'TOKEN_INVALID' })

    await db
      .update(users)
      .set({ passwordHash: await bcrypt.hash(parsed.data.password, 12), updatedAt: new Date() })
      .where(eq(users.id, row.userId))
    await revokeAllUserTokens(row.userId)
    return res.status(200).json({ success: true })
  } catch {
    return res.status(500).json({ error: 'Internal error', code: 'INTERNAL_ERROR' })
  }
}
