import { timingSafeEqual } from 'node:crypto'
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { and, eq, gte, isNull } from 'drizzle-orm'
import { env } from '../../src/lib/env'
import { db } from '../../src/server/db'
import { sessions } from '../../src/server/db/schema'
import { generateInsights } from '../../src/server/services/patternService'

const MAX_USERS = 500

/** Vercel Cron: recompute pattern cards for every user with a round in the last 90 days. */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!env.CRON_SECRET) return res.status(503).json({ error: 'Cron not configured', code: 'NOT_CONFIGURED' })
  const given = Buffer.from(String(req.headers.authorization ?? ''))
  const want = Buffer.from(`Bearer ${env.CRON_SECRET}`)
  if (given.length !== want.length || !timingSafeEqual(given, want)) return res.status(401).json({ error: 'Unauthorized', code: 'UNAUTHORIZED' })

  const since = new Date(Date.now() - 90 * 86_400_000).toISOString().slice(0, 10)
  const users = await db
    .selectDistinct({ userId: sessions.userId })
    .from(sessions)
    .where(and(eq(sessions.type, 'round'), isNull(sessions.deletedAt), gte(sessions.sessionDate, since)))
    .limit(MAX_USERS)
  let ok = 0
  let failed = 0
  for (const u of users) {
    try {
      await generateInsights(u.userId)
      ok++
    } catch {
      failed++
    }
  }
  return res.status(200).json({ users: users.length, ok, failed })
}
