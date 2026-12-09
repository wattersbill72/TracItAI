import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../../src/server/db'
import { users } from '../../../src/server/db/schema'
import { withAdmin } from '../../../src/server/middleware/auth'
import { revokeAllUserTokens } from '../../../src/server/services/tokenService'

const bodySchema = z
  .object({ isActive: z.boolean().optional(), role: z.enum(['admin', 'user']).optional() })
  .refine((v) => v.isActive !== undefined || v.role !== undefined)

export default withAdmin(async (req, res) => {
  if (req.method !== 'PUT')
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })

  const id = Array.isArray(req.query.id) ? req.query.id[0] : req.query.id
  const parsed = bodySchema.safeParse(req.body)
  if (!id || !parsed.success)
    return res.status(400).json({ error: 'Invalid request', code: 'VALIDATION_ERROR' })

  const [target] = await db
    .select({ id: users.id, isSystemAccount: users.isSystemAccount })
    .from(users)
    .where(eq(users.id, id))
    .limit(1)
  if (!target) return res.status(404).json({ error: 'User not found', code: 'NOT_FOUND' })

  const destructive = parsed.data.isActive === false || parsed.data.role === 'user'
  if (destructive && (target.isSystemAccount || target.id === req.user.id))
    return res.status(403).json({ error: 'Cannot modify this account', code: 'FORBIDDEN' })

  const [user] = await db
    .update(users)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(users.id, id))
    .returning({ id: users.id, email: users.email, name: users.name, role: users.role, isActive: users.isActive })

  if (parsed.data.isActive === false) await revokeAllUserTokens(id)
  return res.status(200).json({ user })
})
