import { timingSafeEqual } from 'node:crypto'
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { env } from '../../src/lib/env'
import { applyCvResult, callbackSchema } from '../../src/server/services/cvService'

/** Modal -> Vercel result delivery. Internal: authenticated by the shared secret, not by a user session. */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  const given = Buffer.from((req.headers.authorization ?? '').replace(/^Bearer /, ''))
  const want = Buffer.from(env.MODAL_CALLBACK_SECRET)
  if (given.length !== want.length || !timingSafeEqual(given, want)) return res.status(401).json({ error: 'Unauthorized', code: 'UNAUTHORIZED' })
  const parsed = callbackSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Invalid callback', code: 'VALIDATION_ERROR' })
  const result = await applyCvResult(parsed.data)
  return result === 'applied' ? res.status(200).json({ ok: true }) : res.status(404).json({ error: 'Unknown shot clip', code: 'NOT_FOUND' })
}
