import { and, eq } from 'drizzle-orm'
import { holeSummarySchema } from '../../../../../src/lib/schemas/shot'
import { db } from '../../../../../src/server/db'
import { holeSummaries } from '../../../../../src/server/db/schema'
import { withAuth } from '../../../../../src/server/middleware/auth'
import { loadOwnedSession, loadRoundHoles, param, recomputeHole } from '../../../../../src/server/services/shotService'
import { recordEvent } from '../../../../../src/server/services/telemetryService'

export default withAuth(async (req, res) => {
  if (req.method !== 'POST' && req.method !== 'PUT')
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  const userId = req.user.id
  const session = await loadOwnedSession(userId, param(req.query.id))
  if (!session) return res.status(404).json({ error: 'Session not found', code: 'NOT_FOUND' })

  const parsed = holeSummarySchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Invalid hole summary', code: 'VALIDATION_ERROR' })
  const d = parsed.data
  const n = Number(param(req.query.n))
  const hole = (await loadRoundHoles(session)).find((h) => h.number === n)
  if (!Number.isInteger(n) || !hole) return res.status(404).json({ error: 'Hole not found', code: 'NOT_FOUND' })
  if (d.putts != null && d.putts > d.score) return res.status(400).json({ error: 'Putts cannot exceed score', code: 'VALIDATION_ERROR' })

  const values = {
    par: hole.par,
    score: d.score,
    fairwayHit: hole.par === 3 ? null : (d.fairwayHit ?? null),
    fairwayMissDirection: d.fairwayHit === false ? (d.fairwayMissDirection ?? null) : null,
    gir: d.gir ?? null,
    putts: d.putts ?? null,
    penaltyStrokes: d.penaltyStrokes,
    notes: d.notes || null,
  }
  const [existing] = await db
    .select({ id: holeSummaries.id })
    .from(holeSummaries)
    .where(and(eq(holeSummaries.userId, userId), eq(holeSummaries.sessionId, session.id), eq(holeSummaries.holeNumber, n)))
    .limit(1)
  const [row] = existing
    ? await db.update(holeSummaries).set(values).where(and(eq(holeSummaries.id, existing.id), eq(holeSummaries.userId, userId))).returning()
    : await db.insert(holeSummaries).values({ userId, sessionId: session.id, holeNumber: n, ...values }).returning()

  // The score decides whether the last shot holed out, so SG for the hole may change.
  await recomputeHole(userId, session, hole)
  await recordEvent({ eventType: 'round.hole_saved', userId, properties: { holeNumber: n } })
  return res.status(existing ? 200 : 201).json({ holeSummary: { id: row.id, holeNumber: n, ...values } })
})
