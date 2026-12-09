import { desc, sql } from 'drizzle-orm'
import { db } from '../../../src/server/db'
import { users } from '../../../src/server/db/schema'
import { withAdmin } from '../../../src/server/middleware/auth'

export default withAdmin(async (req, res) => {
  if (req.method !== 'GET')
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })

  const rows = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      role: users.role,
      isActive: users.isActive,
      isSystemAccount: users.isSystemAccount,
      createdAt: users.createdAt,
      lastLoginAt: sql<string | null>`(select max(t.created_at) from telemetry_events t where t.user_id = ${users.id} and t.event_type = 'auth.login')`,
      roundCount: sql<number>`(select count(*)::int from sessions s where s.user_id = ${users.id} and s.type = 'round')`,
    })
    .from(users)
    .orderBy(desc(users.createdAt))
  return res.status(200).json({ users: rows })
})
