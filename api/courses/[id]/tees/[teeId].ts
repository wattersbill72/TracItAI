import { and, eq, sql } from 'drizzle-orm'
import { teeUpdateSchema } from '../../../../src/lib/schemas/course'
import { db } from '../../../../src/server/db'
import { courseTees, sessions } from '../../../../src/server/db/schema'
import { withAuth } from '../../../../src/server/middleware/auth'
import { loadCourse } from '../../../../src/server/services/courseService'

export default withAuth(async (req, res) => {
  if (req.method !== 'PUT' && req.method !== 'DELETE')
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })

  const id = String(Array.isArray(req.query.id) ? req.query.id[0] : req.query.id)
  const teeId = String(Array.isArray(req.query.teeId) ? req.query.teeId[0] : req.query.teeId)
  const course = await loadCourse(req.user.id, id)
  const tee = course?.tees.find((t) => t.id === teeId)
  if (!course || !tee) return res.status(404).json({ error: 'Tee not found', code: 'NOT_FOUND' })

  if (req.method === 'PUT') {
    const parsed = teeUpdateSchema.safeParse(req.body)
    if (!parsed.success) return res.status(400).json({ error: 'Invalid request', code: 'VALIDATION_ERROR' })
    const { name, color, courseRating, slopeRating } = parsed.data
    if (name && course.tees.some((t) => t.id !== teeId && t.name.toLowerCase() === name.toLowerCase()))
      return res.status(409).json({ error: 'A tee with that name already exists', code: 'TEE_EXISTS' })
    await db
      .update(courseTees)
      .set({
        ...(name !== undefined && { teeName: name }),
        ...(color !== undefined && { teeColor: color }),
        ...(courseRating !== undefined && { courseRating: courseRating === null ? null : courseRating.toFixed(1) }),
        ...(slopeRating !== undefined && { slopeRating }),
      })
      .where(and(eq(courseTees.id, teeId), eq(courseTees.courseId, id)))
    return res.status(200).json({ course: await loadCourse(req.user.id, id) })
  }

  if (course.tees.length <= 1)
    return res.status(409).json({ error: 'A course needs at least one tee', code: 'LAST_TEE' })
  const [used] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(sessions)
    .where(and(eq(sessions.teeId, teeId), eq(sessions.userId, req.user.id)))
  if (used.n > 0)
    return res.status(409).json({ error: 'This tee is used by existing sessions', code: 'TEE_IN_USE' })
  await db.delete(courseTees).where(and(eq(courseTees.id, teeId), eq(courseTees.courseId, id)))
  return res.status(200).json({ course: await loadCourse(req.user.id, id) })
})
