import type { VercelRequest, VercelResponse } from '@vercel/node'
import { and, eq, gt, isNull } from 'drizzle-orm'
import { db } from '../../../../src/server/db'
import { invites } from '../../../../src/server/db/schema'
import { sha256Hex } from '../../../../src/server/services/tokenService'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET')
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })

  const token = Array.isArray(req.query.token) ? req.query.token[0] : req.query.token
  try {
    const [invite] = token
      ? await db
          .select({ email: invites.email, name: invites.name })
          .from(invites)
          .where(
            and(eq(invites.tokenHash, sha256Hex(token)), isNull(invites.usedAt), gt(invites.expiresAt, new Date())),
          )
          .limit(1)
      : []
    if (!invite)
      return res.status(400).json({ error: 'Invite expired or already used', code: 'INVITE_INVALID' })
    return res.status(200).json({ valid: true, email: invite.email, ...(invite.name && { name: invite.name }) })
  } catch {
    return res.status(500).json({ error: 'Internal error', code: 'INTERNAL_ERROR' })
  }
}
