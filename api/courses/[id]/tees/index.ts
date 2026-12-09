import { randomUUID } from 'node:crypto'
import { teeInputSchema } from '../../../../src/lib/schemas/course'
import { db } from '../../../../src/server/db'
import { courseHoles, courseTees } from '../../../../src/server/db/schema'
import { withAuth } from '../../../../src/server/middleware/auth'
import { loadCourse } from '../../../../src/server/services/courseService'

export default withAuth(async (req, res) => {
  if (req.method !== 'POST')
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })

  const id = String(Array.isArray(req.query.id) ? req.query.id[0] : req.query.id)
  const course = await loadCourse(req.user.id, id)
  if (!course) return res.status(404).json({ error: 'Course not found', code: 'NOT_FOUND' })

  const parsed = teeInputSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Invalid tee', code: 'VALIDATION_ERROR' })
  const tee = parsed.data

  if (course.tees.some((t) => t.name.toLowerCase() === tee.name.toLowerCase()))
    return res.status(409).json({ error: 'A tee with that name already exists', code: 'TEE_EXISTS' })
  const expected = Math.max(0, ...course.tees.map((t) => t.holes.length))
  if (expected > 0 && tee.holes.length !== expected)
    return res.status(400).json({ error: `Tee must have ${expected} holes`, code: 'VALIDATION_ERROR' })

  const teeId = randomUUID()
  const total = tee.totalYards ?? (tee.holes.every((h) => h.yards) ? tee.holes.reduce((s, h) => s + (h.yards ?? 0), 0) : null)
  await db.batch([
    db.insert(courseTees).values({
      id: teeId,
      courseId: id,
      teeName: tee.name,
      teeColor: tee.color ?? null,
      totalYards: total,
      courseRating: tee.courseRating == null ? null : tee.courseRating.toFixed(1),
      slopeRating: tee.slopeRating ?? null,
    }),
    db.insert(courseHoles).values(
      tee.holes.map((h) => ({
        courseId: id,
        teeId,
        holeNumber: h.number,
        par: h.par,
        yards: h.yards ?? null,
        handicapIndex: h.handicapIndex ?? null,
      })),
    ),
  ])
  const updated = await loadCourse(req.user.id, id)
  return res.status(201).json({ tee: updated?.tees.find((t) => t.id === teeId) })
})
