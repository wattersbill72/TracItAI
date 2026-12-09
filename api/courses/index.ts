import { desc, eq, sql } from 'drizzle-orm'
import { createFromGISchema } from '../../src/lib/schemas/course'
import { db } from '../../src/server/db'
import { courses, courseTees } from '../../src/server/db/schema'
import { withAuth } from '../../src/server/middleware/auth'
import { findDuplicate, insertCourse, loadCourse } from '../../src/server/services/courseService'
import { GIUnavailableError, getScorecardCached } from '../../src/server/services/golfIntelligenceService'

export default withAuth(async (req, res) => {
  const userId = req.user.id

  if (req.method === 'GET') {
    const rows = await db
      .select({
        id: courses.id,
        name: courses.name,
        city: courses.city,
        state: courses.state,
        createdAt: courses.createdAt,
        teeCount: sql<number>`(select count(*)::int from ${courseTees} t where t.course_id = ${courses.id})`,
      })
      .from(courses)
      .where(eq(courses.createdBy, userId))
      .orderBy(desc(courses.createdAt))
    return res.status(200).json({ courses: rows })
  }

  if (req.method !== 'POST')
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })

  const parsed = createFromGISchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Invalid request', code: 'VALIDATION_ERROR' })
  const { giId, selectedTees, allowDuplicate, edits } = parsed.data

  let scorecard
  try {
    scorecard = (await getScorecardCached(giId)).scorecard
  } catch (e) {
    if (e instanceof GIUnavailableError)
      return res.status(503).json({ error: 'Course data is unavailable right now', code: 'GI_UNAVAILABLE' })
    throw e
  }

  const name = edits?.name ?? scorecard.courseName
  const city = edits?.city ?? scorecard.city
  const state = edits?.state ?? scorecard.state
  if (!allowDuplicate) {
    const dup = await findDuplicate(userId, name, city, giId)
    if (dup)
      return res.status(409).json({ error: `"${dup.name}" is already in your library`, code: 'DUPLICATE_COURSE', existingId: dup.id })
  }

  const wanted = selectedTees ? new Set(selectedTees.map((t) => t.toLowerCase())) : null
  const tees = scorecard.tees
    .filter((t) => !wanted || wanted.has(t.name.toLowerCase()))
    .map((t) => {
      const modifiedHoles = new Set<number>()
      const holes = t.holes.map((h) => {
        const edit = edits?.holes?.find((e) => e.tee.toLowerCase() === t.name.toLowerCase() && e.number === h.number)
        if (edit) modifiedHoles.add(h.number)
        return {
          number: h.number,
          par: edit?.par ?? h.par,
          yards: edit?.yards === undefined ? h.yards || null : edit.yards,
          handicapIndex: edit?.handicapIndex === undefined ? h.handicapIndex || null : edit.handicapIndex,
        }
      })
      return {
        name: t.name,
        color: t.color || null,
        totalYards: null,
        courseRating: t.courseRating || null,
        slopeRating: t.slopeRating || null,
        holes,
        modifiedHoles,
      }
    })
  if (tees.length === 0) return res.status(400).json({ error: 'Select at least one tee', code: 'VALIDATION_ERROR' })
  if (tees.some((t) => t.holes.length < 9 || t.holes.some((h) => h.par < 3 || h.par > 6)))
    return res.status(502).json({ error: 'Course data was incomplete', code: 'GI_UNAVAILABLE' })

  const id = await insertCourse(userId, {
    name,
    city,
    state,
    country: scorecard.country || 'USA',
    giId,
    manual: false,
    tees,
  })
  return res.status(201).json({ course: await loadCourse(userId, id) })
})
