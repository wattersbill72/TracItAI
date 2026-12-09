import type { VercelRequest, VercelResponse } from '@vercel/node'
import { createHash } from 'node:crypto'
import { z } from 'zod'
import { validateJWT } from '../src/server/middleware/auth'
import { deviceTypeFromUserAgent, recordEvent } from '../src/server/services/telemetryService'
import { clientIp, isRateLimited, rateLimitKey, recordFailure } from '../src/server/services/rateLimit'

// Client-reportable events only: dotted lowercase names. Server-owned events (auth.login*, api.error)
// are recorded by their handlers and rejected here.
const SERVER_ONLY = /^(auth\.login|auth\.login_failed|api\.error)$/
const bodySchema = z.object({
  eventType: z.string().regex(/^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$/).max(64),
  properties: z.record(z.union([z.string().max(200), z.number(), z.boolean(), z.null()])).optional(),
})

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST')
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })

  const ip = clientIp(req)
  const key = rateLimitKey(ip, 'telemetry')
  if (isRateLimited(key, Date.now(), { max: 60, windowMs: 60_000 }))
    return res.status(429).json({ error: 'Too many events', code: 'RATE_LIMITED' })
  recordFailure(key, Date.now(), 60_000)

  const parsed = bodySchema.safeParse(req.body)
  if (!parsed.success || SERVER_ONLY.test(parsed.data.eventType))
    return res.status(400).json({ error: 'Invalid event', code: 'VALIDATION_ERROR' })

  let userId: string | null = null
  const auth = req.headers.authorization
  if (auth?.startsWith('Bearer ')) {
    try {
      userId = validateJWT(auth.slice(7)).sub
    } catch {
      // anonymous event
    }
  }

  await recordEvent({
    eventType: parsed.data.eventType,
    userId,
    properties: parsed.data.properties,
    ipHash: createHash('sha256').update(ip).digest('hex'),
    deviceType: deviceTypeFromUserAgent(req.headers['user-agent']),
  })
  return res.status(204).end()
}
