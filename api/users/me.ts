import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../src/server/db'
import { users } from '../../src/server/db/schema'
import { withAuth } from '../../src/server/middleware/auth'
import { toPublicUser } from '../../src/server/services/userDto'

const bodySchema = z.object({ name: z.string().trim().min(1).max(100) })

export default withAuth(async (req, res) => {
  if (req.method !== 'PUT')
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })

  const parsed = bodySchema.safeParse(req.body)
  if (!parsed.success)
    return res.status(400).json({ error: 'Name is required', code: 'VALIDATION_ERROR' })

  const [user] = await db
    .update(users)
    .set({ name: parsed.data.name, updatedAt: new Date() })
    .where(eq(users.id, req.user.id))
    .returning({ id: users.id, name: users.name, email: users.email, role: users.role })
  if (!user) return res.status(404).json({ error: 'User not found', code: 'NOT_FOUND' })
  return res.status(200).json({ user: toPublicUser(user) })
})
