import { manualCourseSchema } from '../../src/lib/schemas/course'
import { withAuth } from '../../src/server/middleware/auth'
import { findDuplicate, insertCourse, loadCourse } from '../../src/server/services/courseService'
import { recordEvent } from '../../src/server/services/telemetryService'

export default withAuth(async (req, res) => {
  if (req.method !== 'POST')
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })

  const parsed = manualCourseSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Invalid course details', code: 'VALIDATION_ERROR' })
  const { allowDuplicate, country, ...course } = parsed.data

  if (!allowDuplicate) {
    const dup = await findDuplicate(req.user.id, course.name, course.city)
    if (dup)
      return res.status(409).json({ error: `"${dup.name}" is already in your library`, code: 'DUPLICATE_COURSE', existingId: dup.id })
  }

  const id = await insertCourse(req.user.id, { ...course, country: country || 'USA', giId: null, manual: true })
  await recordEvent({ eventType: 'course.manual_entry', userId: req.user.id, properties: { courseName: course.name } })
  return res.status(201).json({ course: await loadCourse(req.user.id, id) })
})
