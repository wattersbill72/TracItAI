import { eq } from 'drizzle-orm'
import { inviteCreateSchema } from '../../src/lib/schemas/auth'
import { env } from '../../src/lib/env'
import { db } from '../../src/server/db'
import { invites, users, waitlist } from '../../src/server/db/schema'
import { withAdmin } from '../../src/server/middleware/auth'
import { sendInviteEmail } from '../../src/server/services/emailService'
import { generateOpaqueToken, sha256Hex } from '../../src/server/services/tokenService'

const INVITE_TTL_MS = 48 * 60 * 60 * 1000

export default withAdmin(async (req, res) => {
  if (req.method !== 'POST')
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })

  const parsed = inviteCreateSchema.safeParse(req.body)
  if (!parsed.success)
    return res.status(400).json({ error: 'Invalid request', code: 'VALIDATION_ERROR' })

  const email = parsed.data.email.toLowerCase()
  const [existingUser] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1)
  if (existingUser)
    return res.status(409).json({ error: 'A user with that email already exists', code: 'EMAIL_TAKEN' })

  const [waitlisted] = await db.select({ name: waitlist.name }).from(waitlist).where(eq(waitlist.email, email)).limit(1)
  const name = parsed.data.name ?? waitlisted?.name ?? null

  const token = generateOpaqueToken()
  const expiresAt = new Date(Date.now() + INVITE_TTL_MS)
  const [invite] = await db
    .insert(invites)
    .values({ email, name, tokenHash: sha256Hex(token), createdBy: req.user.id, expiresAt })
    .returning({ id: invites.id, email: invites.email, expiresAt: invites.expiresAt })

  if (waitlisted) {
    await db.update(waitlist).set({ status: 'invited', actionedAt: new Date() }).where(eq(waitlist.email, email))
  }

  try {
    await sendInviteEmail(email, name, `${env.APP_URL}/invite/${token}`)
  } catch {
    // Invite exists but was not delivered; the admin can resend from the console (#014).
    return res.status(502).json({ error: 'Invite created but email failed to send', code: 'EMAIL_FAILED' })
  }
  return res.status(201).json({ invite })
})
