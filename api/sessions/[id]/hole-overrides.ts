import { and, asc, eq, isNull } from 'drizzle-orm'
import { holeOverrideSchema } from '../../../src/lib/schemas/course'
import { db } from '../../../src/server/db'
import { sessionHoleOverrides, sessions } from '../../../src/server/db/schema'
import { withAuth } from '../../../src/server/middleware/auth'
import { UUID_RE } from '../../../src/server/services/courseService'

export default withAuth(async (req, res) => {
  if (req.method !== 'POST' && req.method !== 'GET')
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })

  const id = String(Array.isArray(req.query.id) ? req.query.id[0] : req.query.id)
  const userId = req.user.id
  const [session] = UUID_RE.test(id)
    ? await db.select({ id: sessions.id }).from(sessions).where(and(eq(sessions.id, id), eq(sessions.userId, userId), isNull(sessions.deletedAt))).limit(1)
    : []
  if (!session) return res.status(404).json({ error: 'Session not found', code: 'NOT_FOUND' })

  const read = async () =>
    (
      await db
        .select({ holeNumber: sessionHoleOverrides.holeNumber, type: sessionHoleOverrides.overrideType, note: sessionHoleOverrides.note })
        .from(sessionHoleOverrides)
        .where(and(eq(sessionHoleOverrides.sessionId, id), eq(sessionHoleOverrides.userId, userId)))
        .orderBy(asc(sessionHoleOverrides.holeNumber))
    ).map((o) => ({ ...o, note: o.note ?? undefined }))

  if (req.method === 'GET') return res.status(200).json({ session: { id, overrides: await read() } })

  const parsed = holeOverrideSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Invalid overrides', code: 'VALIDATION_ERROR' })

  // Replace the whole set atomically.
  const del = db
    .delete(sessionHoleOverrides)
    .where(and(eq(sessionHoleOverrides.sessionId, id), eq(sessionHoleOverrides.userId, userId)))
  if (parsed.data.overrides.length === 0) await del
  else
    await db.batch([
      del,
      db.insert(sessionHoleOverrides).values(
        parsed.data.overrides.map((o) => ({
          userId,
          sessionId: id,
          holeNumber: o.holeNumber,
          overrideType: o.type,
          note: o.type === 'custom_note' ? o.note : (o.note ?? null),
        })),
      ),
    ])
  return res.status(200).json({ session: { id, overrides: await read() } })
})
