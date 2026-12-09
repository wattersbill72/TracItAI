import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../src/server/db'
import { shotTags } from '../../src/server/db/schema'
import { withAuth } from '../../src/server/middleware/auth'
import { param } from '../../src/server/services/shotService'
import { loadOwnedTag } from '../../src/server/services/tagService'
import { recordEvent } from '../../src/server/services/telemetryService'

const bodySchema = z.object({ userConfirmed: z.boolean() })

export default withAuth(async (req, res) => {
  if (req.method !== 'PUT' && req.method !== 'DELETE') return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  const userId = req.user.id
  const tag = await loadOwnedTag(userId, param(req.query.id))
  if (!tag) return res.status(404).json({ error: 'Tag not found', code: 'NOT_FOUND' })

  if (req.method === 'DELETE') {
    if (tag.source !== 'user') return res.status(400).json({ error: 'Reject auto-detected tags instead of deleting them', code: 'VALIDATION_ERROR' })
    await db.delete(shotTags).where(eq(shotTags.id, tag.id))
    return res.status(204).end()
  }
  const parsed = bodySchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Invalid request', code: 'VALIDATION_ERROR' })
  await db.update(shotTags).set({ userConfirmed: parsed.data.userConfirmed }).where(and(eq(shotTags.id, tag.id)))
  await recordEvent({ eventType: parsed.data.userConfirmed ? 'tag.confirmed' : 'tag.rejected', userId, properties: { tagKey: tag.tagKey, source: tag.source } })
  return res.status(200).json({ tag: { id: tag.id, userConfirmed: parsed.data.userConfirmed } })
})
