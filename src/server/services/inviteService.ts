import { eq } from 'drizzle-orm'
import { env } from '../../lib/env'
import { db } from '../db'
import { invites, users, waitlist } from '../db/schema'
import { sendInviteEmail } from './emailService'
import { generateOpaqueToken, sha256Hex } from './tokenService'

export const INVITE_TTL_MS = 48 * 60 * 60 * 1000

export class InviteError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
  ) {
    super(message)
  }
}

export interface InviteResult {
  id: string
  email: string
  expiresAt: Date
}

const link = (token: string) => `${env.APP_URL}/invite/${token}`

async function deliver(email: string, name: string | null, token: string): Promise<void> {
  try {
    await sendInviteEmail(email, name, link(token))
  } catch {
    throw new InviteError('Invite saved but the email failed to send. Use Resend.', 502, 'EMAIL_FAILED')
  }
}

export async function issueInvite(input: { email: string; name?: string | null; createdBy: string }): Promise<InviteResult> {
  const email = input.email.trim().toLowerCase()
  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1)
  if (existing) throw new InviteError('A user with that email already exists', 409, 'EMAIL_TAKEN')

  const [waitlisted] = await db.select({ name: waitlist.name }).from(waitlist).where(eq(waitlist.email, email)).limit(1)
  const name = input.name ?? waitlisted?.name ?? null

  const token = generateOpaqueToken()
  const [invite] = await db
    .insert(invites)
    .values({
      email,
      name,
      tokenHash: sha256Hex(token),
      createdBy: input.createdBy,
      expiresAt: new Date(Date.now() + INVITE_TTL_MS),
    })
    .returning({ id: invites.id, email: invites.email, expiresAt: invites.expiresAt })

  if (waitlisted) {
    await db.update(waitlist).set({ status: 'invited', actionedAt: new Date() }).where(eq(waitlist.email, email))
  }
  await deliver(email, name, token)
  return invite
}

export async function resendInvite(id: string): Promise<InviteResult> {
  const [row] = await db.select().from(invites).where(eq(invites.id, id)).limit(1)
  if (!row) throw new InviteError('Invite not found', 404, 'NOT_FOUND')
  if (row.usedAt) throw new InviteError('Invite already used', 409, 'INVITE_USED')

  const token = generateOpaqueToken()
  const [invite] = await db
    .update(invites)
    .set({ tokenHash: sha256Hex(token), expiresAt: new Date(Date.now() + INVITE_TTL_MS) })
    .where(eq(invites.id, id))
    .returning({ id: invites.id, email: invites.email, expiresAt: invites.expiresAt })
  await deliver(row.email, row.name, token)
  return invite
}
