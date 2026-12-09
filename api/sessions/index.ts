import { randomUUID } from 'node:crypto'
import { and, desc, eq } from 'drizzle-orm'
import { createRoundSchema } from '../../src/lib/schemas/course'
import { db } from '../../src/server/db'
import { courses, sessionHoleOverrides, sessions } from '../../src/server/db/schema'
import { withAuth } from '../../src/server/middleware/auth'
import { loadCourse } from '../../src/server/services/courseService'
import { recordEvent } from '../../src/server/services/telemetryService'

export default withAuth(async (req, res) => {
  if (req.method === 'GET') {
    const rows = await db
      .select({ id: sessions.id, sessionDate: sessions.sessionDate, teeUsed: sessions.teeUsed, courseName: courses.name })
      .from(sessions)
      .leftJoin(courses, eq(courses.id, sessions.courseId))
      .where(and(eq(sessions.userId, req.user.id), eq(sessions.type, 'round')))
      .orderBy(desc(sessions.sessionDate), desc(sessions.createdAt))
      .limit(50)
    return res.status(200).json({ rounds: rows })
  }
  if (req.method !== 'POST')
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })

  const parsed = createRoundSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Invalid round details', code: 'VALIDATION_ERROR' })
  const d = parsed.data
  const userId = req.user.id

  const date = new Date(`${d.sessionDate}T00:00:00Z`)
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== d.sessionDate)
    return res.status(400).json({ error: 'Invalid date', code: 'VALIDATION_ERROR' })
  if (date.getTime() > Date.now() + 2 * 86_400_000)
    return res.status(400).json({ error: 'Round date cannot be in the future', code: 'VALIDATION_ERROR' })

  const course = await loadCourse(userId, d.courseId)
  const tee = course?.tees.find((t) => t.id === d.teeId)
  if (!course || !tee) return res.status(404).json({ error: 'Course or tee not found', code: 'NOT_FOUND' })
  if (d.holeOverrides?.some((o) => o.holeNumber > tee.holes.length))
    return res.status(400).json({ error: 'Hole override outside this course', code: 'VALIDATION_ERROR' })

  const id = randomUUID()
  const row = db.insert(sessions).values({
    id,
    userId,
    type: 'round',
    sessionDate: d.sessionDate,
    courseId: course.id,
    teeId: tee.id,
    teeUsed: tee.name,
    weatherConditions: d.weatherConditions || null,
    temperatureF: d.temperatureF ?? null,
    windDescription: d.windDescription || null,
  })
  if (d.holeOverrides?.length) {
    await db.batch([
      row,
      db.insert(sessionHoleOverrides).values(
        d.holeOverrides.map((o) => ({ userId, sessionId: id, holeNumber: o.holeNumber, overrideType: o.type, note: o.note ?? null })),
      ),
    ])
  } else {
    await row
  }

  await recordEvent({
    eventType: 'round.created',
    userId,
    properties: { courseId: course.id, camerasConfigured: d.camerasConfigured ?? false, overrides: d.holeOverrides?.length ?? 0 },
  })
  return res.status(201).json({ session: { id, type: 'round', courseId: course.id, sessionDate: d.sessionDate } })
})
