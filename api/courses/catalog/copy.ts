import { z } from 'zod'
import { withAuth } from '../../../src/server/middleware/auth'
import { copyFromCatalog, findDuplicate, loadCatalogCourse, loadCourse } from '../../../src/server/services/courseService'
import { recordEvent } from '../../../src/server/services/telemetryService'

const bodySchema = z.object({ courseId: z.string().uuid(), allowDuplicate: z.boolean().optional() })

// Reads another user's shared course (public reference data, see issue 056); the copy is written under the caller.
export default withAuth(async (req, res) => {
  if (req.method !== 'POST')
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  const parsed = bodySchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Invalid request', code: 'VALIDATION_ERROR' })

  const src = await loadCatalogCourse(parsed.data.courseId)
  if (!src) return res.status(404).json({ error: 'Course not found', code: 'NOT_FOUND' })

  if (!parsed.data.allowDuplicate) {
    const dup = await findDuplicate(req.user.id, src.name, src.city ?? '')
    if (dup) return res.status(409).json({ error: `"${dup.name}" is already in your library`, code: 'DUPLICATE_COURSE', existingId: dup.id })
  }

  const id = await copyFromCatalog(req.user.id, src.id)
  if (!id) return res.status(404).json({ error: 'Course not found', code: 'NOT_FOUND' })
  await recordEvent({ eventType: 'course.catalog_copy', userId: req.user.id, properties: { courseName: src.name } })
  return res.status(201).json({ course: await loadCourse(req.user.id, id) })
})
