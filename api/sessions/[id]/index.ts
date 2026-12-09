import { and, asc, count, eq } from 'drizzle-orm'
import { updateRoundSchema } from '../../../src/lib/schemas/course'
import { db } from '../../../src/server/db'
import { clips, courses, holeSummaries, sessions, shots } from '../../../src/server/db/schema'
import { withAuth } from '../../../src/server/middleware/auth'
import { recordEvent } from '../../../src/server/services/telemetryService'
import { loadPracticeShots } from '../../../src/server/services/practiceService'
import { loadOverrides, notDraft, loadOwnedSession, loadRoundHoles, param, shotDto } from '../../../src/server/services/shotService'

export default withAuth(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'PUT' && req.method !== 'DELETE') return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  const userId = req.user.id
  let session = await loadOwnedSession(userId, param(req.query.id))
  if (!session) return res.status(404).json({ error: 'Session not found', code: 'NOT_FOUND' })

  if (req.method === 'DELETE') {
    // Soft delete: the session, its shots and clips vanish from every list and trend; the rows stay for referential integrity.
    await db.update(sessions).set({ deletedAt: new Date() }).where(and(eq(sessions.id, session.id), eq(sessions.userId, userId)))
    await recordEvent({ eventType: 'session.deleted', userId, properties: { type: session.type } })
    return res.status(200).json({ success: true })
  }

  if (session.type !== 'round') {
    if (req.method === 'PUT') return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
    const [clipRow, practiceShots] = await Promise.all([
      db.select({ n: count() }).from(clips).where(and(eq(clips.sessionId, session.id), eq(clips.userId, userId))),
      loadPracticeShots(userId, session.id),
    ])
    return res.status(200).json({
      session: { id: session.id, type: session.type, sessionDate: session.sessionDate, intention: session.intention },
      shots: practiceShots,
      clipCount: clipRow[0]?.n ?? 0,
    })
  }

  if (req.method === 'PUT') {
    const parsed = updateRoundSchema.safeParse(req.body)
    if (!parsed.success) return res.status(400).json({ error: 'Invalid round details', code: 'VALIDATION_ERROR' })
    const d = parsed.data
    const date = new Date(`${d.sessionDate}T00:00:00Z`)
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== d.sessionDate)
      return res.status(400).json({ error: 'Invalid date', code: 'VALIDATION_ERROR' })
    if (date.getTime() > Date.now() + 2 * 86_400_000)
      return res.status(400).json({ error: 'Round date cannot be in the future', code: 'VALIDATION_ERROR' })
    const [updated] = await db
      .update(sessions)
      .set({
        sessionDate: d.sessionDate,
        weatherConditions: d.weatherConditions || null,
        temperatureF: d.temperatureF ?? null,
        windDescription: d.windDescription || null,
      })
      .where(and(eq(sessions.id, session.id), eq(sessions.userId, userId)))
      .returning()
    session = updated
  }

  const [holes, summaries, shotRows, overrides, clipRow, courseRow] = await Promise.all([
    loadRoundHoles(session),
    db.select().from(holeSummaries).where(and(eq(holeSummaries.sessionId, session.id), eq(holeSummaries.userId, userId))).orderBy(asc(holeSummaries.holeNumber)),
    db.select().from(shots).where(and(eq(shots.sessionId, session.id), eq(shots.userId, userId), notDraft)).orderBy(asc(shots.holeNumber), asc(shots.shotNumber)),
    loadOverrides(userId, session.id),
    db.select({ n: count() }).from(clips).where(and(eq(clips.sessionId, session.id), eq(clips.userId, userId))),
    session.courseId ? db.select({ name: courses.name }).from(courses).where(and(eq(courses.id, session.courseId), eq(courses.createdBy, userId))).limit(1) : Promise.resolve([]),
  ])

  return res.status(200).json({
    session: {
      id: session.id,
      type: session.type,
      sessionDate: session.sessionDate,
      courseId: session.courseId,
      courseName: courseRow[0]?.name ?? null,
      teeUsed: session.teeUsed,
      weatherConditions: session.weatherConditions,
      temperatureF: session.temperatureF,
      windDescription: session.windDescription,
    },
    holes,
    overrides: overrides.map((o) => ({ ...o, note: o.note ?? undefined })),
    holeSummaries: summaries.map((h) => ({
      holeNumber: h.holeNumber,
      par: h.par,
      score: h.score,
      fairwayHit: h.fairwayHit,
      fairwayMissDirection: h.fairwayMissDirection,
      gir: h.gir,
      putts: h.putts,
      penaltyStrokes: h.penaltyStrokes,
      notes: h.notes,
    })),
    shots: shotRows.map(shotDto),
    clipCount: clipRow[0]?.n ?? 0,
  })
})
