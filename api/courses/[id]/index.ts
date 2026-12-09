import { and, eq, sql } from 'drizzle-orm'
import { courseUpdateSchema } from '../../../src/lib/schemas/course'
import { db } from '../../../src/server/db'
import { courses, sessions } from '../../../src/server/db/schema'
import { withAuth } from '../../../src/server/middleware/auth'
import { loadCourse } from '../../../src/server/services/courseService'

export default withAuth(async (req, res) => {
  const id = String(Array.isArray(req.query.id) ? req.query.id[0] : req.query.id)
  const userId = req.user.id
  const course = await loadCourse(userId, id) // null for unknown or someone else's course
  if (!course) return res.status(404).json({ error: 'Course not found', code: 'NOT_FOUND' })

  if (req.method === 'GET') return res.status(200).json({ course })

  if (req.method === 'PUT') {
    const parsed = courseUpdateSchema.safeParse(req.body)
    if (!parsed.success) return res.status(400).json({ error: 'Invalid request', code: 'VALIDATION_ERROR' })
    await db.update(courses).set(parsed.data).where(and(eq(courses.id, id), eq(courses.createdBy, userId)))
    return res.status(200).json({ course: await loadCourse(userId, id) })
  }

  if (req.method === 'DELETE') {
    const [used] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(sessions)
      .where(and(eq(sessions.courseId, id), eq(sessions.userId, userId)))
    if (used.n > 0)
      return res.status(409).json({ error: 'This course is used by existing sessions and cannot be deleted', code: 'COURSE_IN_USE' })
    await db.delete(courses).where(and(eq(courses.id, id), eq(courses.createdBy, userId)))
    return res.status(200).json({ success: true })
  }

  return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
})
