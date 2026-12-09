import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../../src/server/db'
import { shots } from '../../../src/server/db/schema'
import { withAuth } from '../../../src/server/middleware/auth'
import { param } from '../../../src/server/services/shotService'
import { loadOwnedShot } from '../../../src/server/services/tagService'

const bodySchema = z.object({ notes: z.string().max(280) })

export default withAuth(async (req, res) => {
  if (req.method !== 'PUT') return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  const parsed = bodySchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Notes are limited to 280 characters', code: 'VALIDATION_ERROR' })
  const shot = await loadOwnedShot(req.user.id, param(req.query.id))
  if (!shot) return res.status(404).json({ error: 'Shot not found', code: 'NOT_FOUND' })
  const notes = parsed.data.notes.trim() || null
  await db.update(shots).set({ notes }).where(and(eq(shots.id, shot.id), eq(shots.userId, req.user.id)))
  return res.status(200).json({ shot: { id: shot.id, notes } })
})
