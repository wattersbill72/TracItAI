import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { categoryOf } from '../../../src/lib/tags'
import { db } from '../../../src/server/db'
import { shotTags } from '../../../src/server/db/schema'
import { withAuth } from '../../../src/server/middleware/auth'
import { param } from '../../../src/server/services/shotService'
import { loadOwnedShot, tagDto } from '../../../src/server/services/tagService'

const bodySchema = z.object({
  tagCategory: z.enum(['ball_flight', 'swing_feel', 'situation', 'quality', 'custom']),
  tagKey: z.string().trim().min(1).max(40).regex(/^[a-z0-9_]+$/, 'lowercase letters, numbers and underscores'),
  tagValue: z.string().trim().min(1).max(60).optional(),
  source: z.literal('user'),
})

/** Adds a user tag. Idempotent: adding a tag the shot already has returns it. */
export default withAuth(async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  const parsed = bodySchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Invalid tag', code: 'VALIDATION_ERROR' })
  const shot = await loadOwnedShot(req.user.id, param(req.query.id))
  if (!shot) return res.status(404).json({ error: 'Shot not found', code: 'NOT_FOUND' })
  const d = parsed.data
  const category = categoryOf(d.tagKey) ?? d.tagCategory
  const [existing] = await db.select().from(shotTags).where(and(eq(shotTags.shotId, shot.id), eq(shotTags.tagKey, d.tagKey), eq(shotTags.source, 'user'))).limit(1)
  if (existing) return res.status(200).json({ tag: tagDto(existing) })
  const [tag] = await db
    .insert(shotTags)
    .values({ shotId: shot.id, tagCategory: category, tagKey: d.tagKey, tagValue: d.tagValue ?? d.tagKey.replace(/_/g, ' '), source: 'user', userConfirmed: true })
    .returning()
  return res.status(201).json({ tag: tagDto(tag) })
})
