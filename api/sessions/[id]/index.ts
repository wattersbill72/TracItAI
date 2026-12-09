import { and, asc, eq } from 'drizzle-orm'
import { db } from '../../../src/server/db'
import { courses, holeSummaries, shots } from '../../../src/server/db/schema'
import { withAuth } from '../../../src/server/middleware/auth'
import { loadOverrides, loadOwnedSession, loadRoundHoles, param, shotDto } from '../../../src/server/services/shotService'

export default withAuth(async (req, res) => {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  const userId = req.user.id
  const session = await loadOwnedSession(userId, param(req.query.id))
  if (!session) return res.status(404).json({ error: 'Session not found', code: 'NOT_FOUND' })

  const [holes, summaries, shotRows, overrides, courseRow] = await Promise.all([
    loadRoundHoles(session),
    db.select().from(holeSummaries).where(and(eq(holeSummaries.sessionId, session.id), eq(holeSummaries.userId, userId))).orderBy(asc(holeSummaries.holeNumber)),
    db.select().from(shots).where(and(eq(shots.sessionId, session.id), eq(shots.userId, userId))).orderBy(asc(shots.holeNumber), asc(shots.shotNumber)),
    loadOverrides(userId, session.id),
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
  })
})
