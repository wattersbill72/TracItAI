import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../../../src/server/db'
import { shots } from '../../../src/server/db/schema'
import { withAuth } from '../../../src/server/middleware/auth'
import { param } from '../../../src/server/services/shotService'
import { loadOwnedShot } from '../../../src/server/services/tagService'

const v = z.number().min(-10).max(10).nullish()
const bodySchema = z.object({ sgOffTee: v, sgApproach: v, sgAroundGreen: v, sgPutting: v, clear: z.boolean().optional() })

/** Manual SG values from another app. Set values replace the calculation for this shot; `clear` returns to calculated. */
export default withAuth(async (req, res) => {
  if (req.method !== 'PUT') return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  const parsed = bodySchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Invalid values', code: 'VALIDATION_ERROR' })
  const userId = req.user.id
  const shot = await loadOwnedShot(userId, param(req.query.id))
  if (!shot) return res.status(404).json({ error: 'Shot not found', code: 'NOT_FOUND' })
  const d = parsed.data
  if (d.clear) {
    await db.update(shots).set({ sgSource: 'calculated' }).where(and(eq(shots.id, shot.id), eq(shots.userId, userId)))
    return res.status(200).json({ ok: true, note: 'Calculated values return the next time the hole is saved.' })
  }
  const cols = { sgOffTee: d.sgOffTee, sgApproach: d.sgApproach, sgAroundGreen: d.sgAroundGreen, sgPutting: d.sgPutting }
  const entries = Object.entries(cols).filter(([, x]) => x !== undefined && x !== null) as [string, number][]
  if (!entries.length) return res.status(400).json({ error: 'Enter at least one value', code: 'VALIDATION_ERROR' })
  const total = entries.reduce((a, [, x]) => a + x, 0)
  await db
    .update(shots)
    .set({
      sgOffTee: d.sgOffTee == null ? null : d.sgOffTee.toFixed(3),
      sgApproach: d.sgApproach == null ? null : d.sgApproach.toFixed(3),
      sgAroundGreen: d.sgAroundGreen == null ? null : d.sgAroundGreen.toFixed(3),
      sgPutting: d.sgPutting == null ? null : d.sgPutting.toFixed(3),
      sgTotal: total.toFixed(3),
      // ARCCOS_INTEGRATION: Replace manual SG with Arccos API data when available
      // See: src/server/services/arccosService.ts
      sgSource: 'arccos_override',
    })
    .where(and(eq(shots.id, shot.id), eq(shots.userId, userId)))
  return res.status(200).json({ ok: true, sgTotal: Math.round(total * 1000) / 1000 })
})
