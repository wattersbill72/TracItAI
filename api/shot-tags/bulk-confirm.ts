import { and, eq, inArray } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../src/server/db'
import { shotTags, shots } from '../../src/server/db/schema'
import { withAuth } from '../../src/server/middleware/auth'
import { recordEvent } from '../../src/server/services/telemetryService'

const bodySchema = z.object({ tagIds: z.array(z.string().uuid()).min(1).max(100), userConfirmed: z.boolean() })

export default withAuth(async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  const parsed = bodySchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Invalid request', code: 'VALIDATION_ERROR' })
  const userId = req.user.id
  // Only tags on the caller's own shots are touched; anything else is silently ignored.
  const owned = await db
    .select({ id: shotTags.id })
    .from(shotTags)
    .innerJoin(shots, eq(shots.id, shotTags.shotId))
    .where(and(inArray(shotTags.id, parsed.data.tagIds), eq(shots.userId, userId)))
  if (owned.length) await db.update(shotTags).set({ userConfirmed: parsed.data.userConfirmed }).where(inArray(shotTags.id, owned.map((o) => o.id)))
  await recordEvent({ eventType: parsed.data.userConfirmed ? 'tag.confirmed' : 'tag.rejected', userId, properties: { count: owned.length, bulk: true } })
  return res.status(200).json({ updated: owned.length })
})
