import type { VercelRequest, VercelResponse } from '@vercel/node'
import { waitlistSchema } from '../../src/lib/schemas/auth'
import { db } from '../../src/server/db'
import { waitlist } from '../../src/server/db/schema'
import { sendWaitlistConfirmation } from '../../src/server/services/emailService'
import {
  clientIp,
  isRateLimited,
  rateLimitKey,
  recordFailure,
} from '../../src/server/services/rateLimit'

const SUCCESS = { success: true, message: "You're on the list. Check your email." }

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST')
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })

  const key = rateLimitKey(clientIp(req), 'waitlist')
  if (isRateLimited(key))
    return res.status(429).json({ error: 'Too many attempts. Try again later.', code: 'RATE_LIMITED' })
  recordFailure(key)

  const parsed = waitlistSchema.safeParse(req.body)
  if (!parsed.success) {
    const emailBad = parsed.error.issues.some((i) => i.path[0] === 'email')
    return res.status(400).json({
      error: emailBad ? 'Invalid email address' : 'Invalid request',
      code: 'VALIDATION_ERROR',
    })
  }

  try {
    const { name, message } = parsed.data
    const email = parsed.data.email.toLowerCase()
    const inserted = await db
      .insert(waitlist)
      .values({ email, name, message: message || null })
      .onConflictDoNothing()
      .returning({ id: waitlist.id })
    if (inserted.length > 0) {
      await sendWaitlistConfirmation(email, name).catch(() => {})
    }
    return res.status(200).json(SUCCESS)
  } catch {
    return res.status(500).json({ error: 'Internal error', code: 'INTERNAL_ERROR' })
  }
}
