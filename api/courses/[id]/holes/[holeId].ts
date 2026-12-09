import { and, eq } from 'drizzle-orm'
import { holeEditSchema } from '../../../../src/lib/schemas/course'
import { db } from '../../../../src/server/db'
import { courseHoles, courses } from '../../../../src/server/db/schema'
import { withAuth } from '../../../../src/server/middleware/auth'
import { UUID_RE, recomputeTeeTotal } from '../../../../src/server/services/courseService'

export default withAuth(async (req, res) => {
  if (req.method !== 'PUT')
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })

  const id = String(Array.isArray(req.query.id) ? req.query.id[0] : req.query.id)
  const holeId = String(Array.isArray(req.query.holeId) ? req.query.holeId[0] : req.query.holeId)
  const parsed = holeEditSchema.safeParse(req.body)
  if (!parsed.success || Object.keys(parsed.data).length === 0)
    return res.status(400).json({ error: 'Invalid request', code: 'VALIDATION_ERROR' })
  if (!UUID_RE.test(id) || !UUID_RE.test(holeId))
    return res.status(404).json({ error: 'Hole not found', code: 'NOT_FOUND' })

  // Ownership: the hole must belong to a course created by the caller.
  const [owned] = await db
    .select({ id: courseHoles.id })
    .from(courseHoles)
    .innerJoin(courses, eq(courses.id, courseHoles.courseId))
    .where(and(eq(courseHoles.id, holeId), eq(courseHoles.courseId, id), eq(courses.createdBy, req.user.id)))
    .limit(1)
  if (!owned) return res.status(404).json({ error: 'Hole not found', code: 'NOT_FOUND' })

  const [hole] = await db
    .update(courseHoles)
    .set({ ...parsed.data, isModified: true })
    .where(eq(courseHoles.id, holeId))
    .returning()
  await recomputeTeeTotal(hole.teeId)
  return res.status(200).json({
    hole: { id: hole.id, number: hole.holeNumber, par: hole.par, yards: hole.yards, handicapIndex: hole.handicapIndex, isModified: hole.isModified },
  })
})
