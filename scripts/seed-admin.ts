import bcrypt from 'bcryptjs'
import { eq } from 'drizzle-orm'

const ADMIN_EMAIL = 'admin@tracitai.com'

async function seedAdmin() {
  if (!process.env.DATABASE_URL) {
    console.error('ERROR: DATABASE_URL environment variable not set')
    process.exit(1)
  }
  const password = process.env.ADMIN_SEED_PASSWORD
  if (!password) {
    console.error('ERROR: ADMIN_SEED_PASSWORD environment variable not set')
    process.exit(1)
  }

  // Imported after the checks above: the db module validates the full env on load.
  const { db } = await import('../src/server/db')
  const { users } = await import('../src/server/db/schema')

  const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, ADMIN_EMAIL)).limit(1)
  if (existing.length > 0) {
    console.log('Admin account already exists. Skipping.')
    return
  }

  const passwordHash = await bcrypt.hash(password, 12)
  const created = await db
    .insert(users)
    .values({
      email: ADMIN_EMAIL,
      passwordHash,
      name: 'TracItAI Admin',
      role: 'admin',
      isActive: true,
      isSystemAccount: true,
    })
    .onConflictDoNothing()
    .returning({ email: users.email, role: users.role, isSystemAccount: users.isSystemAccount })

  if (created.length === 0) {
    console.log('Admin account already exists. Skipping.')
    return
  }
  const [admin] = created
  console.log('Admin account created:')
  console.log(`   Email: ${admin.email}`)
  console.log(`   Role: ${admin.role}`)
  console.log(`   System account: ${admin.isSystemAccount}`)
  console.log('Remove the admin password from ARCHITECTURE.md now.')
}

seedAdmin().then(
  () => process.exit(0),
  (err) => {
    console.error('Seed failed:', err instanceof Error ? err.message : err)
    process.exit(1)
  },
)
