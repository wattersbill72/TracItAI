import { z } from 'zod'
import { MAX_MARK_ACCURACY_M } from '../../../src/lib/geo'
import { withAuth } from '../../../src/server/middleware/auth'
import { applyGpsDistancesForCourse } from '../../../src/server/services/gpsDistanceService'
import { deleteMark, listMarks, loadCourse, saveMark } from '../../../src/server/services/courseService'
import { recordEvent } from '../../../src/server/services/telemetryService'

const markSchema = z.object({
  hole: z.number().int().min(1).max(18),
  kind: z.enum(['tee', 'green']),
  teeName: z.string().trim().max(50).optional(),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  accuracyM: z.number().min(0),
})

export default withAuth(async (req, res) => {
  const id = String(Array.isArray(req.query.id) ? req.query.id[0] : req.query.id)
  const userId = req.user.id
  const course = await loadCourse(userId, id) // null for unknown or someone else's course
  if (!course) return res.status(404).json({ error: 'Course not found', code: 'NOT_FOUND' })

  if (req.method === 'GET') return res.status(200).json({ marks: await listMarks(userId, course) })

  if (req.method === 'PUT' || req.method === 'DELETE') {
    const q = (k: string) => (Array.isArray(req.query[k]) ? req.query[k]![0] : req.query[k])
    // DELETE carries the spot in the query string (the client's delete helper sends no body).
    const raw = req.method === 'PUT' ? req.body : { hole: Number(q('hole')), kind: q('kind'), teeName: q('teeName'), lat: 0, lon: 0, accuracyM: 0 }
    const parsed = markSchema.safeParse(raw)
    if (!parsed.success) return res.status(400).json({ error: 'Invalid mark', code: 'VALIDATION_ERROR' })
    const m = parsed.data
    if (m.hole > course.tees.reduce((n, t) => Math.max(n, t.holes.length), 0))
      return res.status(400).json({ error: 'That hole is not on this course', code: 'VALIDATION_ERROR' })
    const tee = m.kind === 'tee' ? course.tees.find((t) => t.name.toLowerCase() === (m.teeName ?? '').toLowerCase()) : null
    if (m.kind === 'tee' && !tee) return res.status(400).json({ error: 'Choose one of the course tees', code: 'VALIDATION_ERROR' })
    const teeName = tee?.name ?? ''

    if (req.method === 'DELETE') {
      await deleteMark(userId, id, m.hole, m.kind, teeName)
      return res.status(200).json({ marks: await listMarks(userId, course) })
    }
    if (m.accuracyM > MAX_MARK_ACCURACY_M)
      return res.status(422).json({ error: `GPS accuracy is ±${Math.round(m.accuracyM)} m. Move to open sky and try again.`, code: 'GPS_INACCURATE' })
    await saveMark(userId, id, { hole: m.hole, kind: m.kind, teeName, lat: m.lat, lon: m.lon, accuracyM: m.accuracyM })
    if (m.kind === 'green') await applyGpsDistancesForCourse(userId, id, m.hole)
    await recordEvent({ eventType: 'course.hole_marked', userId, properties: { hole: m.hole, kind: m.kind } })
    return res.status(200).json({ marks: await listMarks(userId, course) })
  }

  return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
})
