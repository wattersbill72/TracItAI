import { randomUUID } from 'node:crypto'
import { and, count, desc, eq, gte, inArray, isNotNull, isNull, lte, sql } from 'drizzle-orm'
import { createRoundSchema } from '../../src/lib/schemas/course'
import { createPracticeSchema } from '../../src/lib/schemas/practice'
import { db } from '../../src/server/db'
import { courses, holeSummaries, sessionHoleOverrides, sessions, shots } from '../../src/server/db/schema'
import { withAuth } from '../../src/server/middleware/auth'
import { loadCourse } from '../../src/server/services/courseService'
import { notDraft } from '../../src/server/services/shotService'
import { recordEvent } from '../../src/server/services/telemetryService'

const PAGE_SIZE = 20
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const one = (v: unknown) => (Array.isArray(v) ? v[0] : v)

/** The caller's non-deleted sessions, newest first, with a key stat per row. */
async function listSessions(userId: string, query: Record<string, unknown>) {
  const t = one(query.type)
  const type = t === 'round' || t === 'range' || t === 'short_game' ? t : null
  const from = typeof one(query.from) === 'string' && DATE_RE.test(one(query.from) as string) ? (one(query.from) as string) : null
  const to = typeof one(query.to) === 'string' && DATE_RE.test(one(query.to) as string) ? (one(query.to) as string) : null
  const limit = Math.min(100, Math.max(1, Number(one(query.limit)) || PAGE_SIZE))
  const where = and(
    eq(sessions.userId, userId),
    isNull(sessions.deletedAt),
    type ? eq(sessions.type, type) : undefined,
    from ? gte(sessions.sessionDate, from) : undefined,
    to ? lte(sessions.sessionDate, to) : undefined,
  )
  const [{ total }] = await db.select({ total: count() }).from(sessions).where(where)
  const pages = Math.max(1, Math.ceil(total / limit))
  const page = Math.min(pages, Math.max(1, Math.floor(Number(one(query.page))) || 1))
  const rows = await db
    .select({ id: sessions.id, type: sessions.type, sessionDate: sessions.sessionDate, teeUsed: sessions.teeUsed, intention: sessions.intention, courseName: courses.name })
    .from(sessions)
    .leftJoin(courses, eq(courses.id, sessions.courseId))
    .where(where)
    .orderBy(desc(sessions.sessionDate), desc(sessions.createdAt))
    .limit(limit)
    .offset((page - 1) * limit)
  const ids = rows.map((r) => r.id)
  const counts = ids.length
    ? await db.select({ sessionId: shots.sessionId, n: count() }).from(shots).where(and(eq(shots.userId, userId), inArray(shots.sessionId, ids), notDraft)).groupBy(shots.sessionId)
    : []
  const scores = ids.length
    ? await db
        .select({ sessionId: holeSummaries.sessionId, score: sql<number>`sum(${holeSummaries.score})::int`, par: sql<number>`sum(${holeSummaries.par})::int`, holes: count() })
        .from(holeSummaries)
        .where(and(eq(holeSummaries.userId, userId), inArray(holeSummaries.sessionId, ids), isNotNull(holeSummaries.score)))
        .groupBy(holeSummaries.sessionId)
    : []
  const shotCount = new Map(counts.map((c) => [c.sessionId, c.n]))
  const score = new Map(scores.map((c) => [c.sessionId, c]))
  const list = rows.map((r) => {
    const n = shotCount.get(r.id) ?? 0
    const sc = score.get(r.id)
    const diff = sc ? sc.score - (sc.par ?? 0) : 0
    const keyStat = r.type === 'round' ? (sc ? `Score: ${sc.score}${sc.par ? ` (${diff > 0 ? '+' : ''}${diff})` : ''}${sc.holes < 18 ? ` · ${sc.holes} holes` : ''}` : 'No score yet') : `${n} shot${n === 1 ? '' : 's'}`
    return { ...r, keyStat, shotCount: n }
  })
  return { sessions: list, rounds: list.filter((r) => r.type === 'round'), total, page, pages }
}

async function createPractice(req: Parameters<Parameters<typeof withAuth>[0]>[0], res: Parameters<Parameters<typeof withAuth>[0]>[1]) {
  const parsed = createPracticeSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Invalid session details', code: 'VALIDATION_ERROR' })
  const d = parsed.data
  const date = new Date(`${d.sessionDate}T00:00:00Z`)
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== d.sessionDate)
    return res.status(400).json({ error: 'Invalid date', code: 'VALIDATION_ERROR' })
  if (date.getTime() > Date.now() + 2 * 86_400_000)
    return res.status(400).json({ error: 'Session date cannot be in the future', code: 'VALIDATION_ERROR' })
  const id = randomUUID()
  await db.insert(sessions).values({ id, userId: req.user.id, type: d.type, sessionDate: d.sessionDate, intention: d.intention || null })
  await recordEvent({ eventType: `session.${d.type}_created`, userId: req.user.id, properties: { camerasConfigured: d.camerasConfigured ?? false } })
  return res.status(201).json({ session: { id, type: d.type, sessionDate: d.sessionDate, intention: d.intention || null } })
}

export default withAuth(async (req, res) => {
  if (req.method === 'GET') return res.status(200).json(await listSessions(req.user.id, req.query))
  if (req.method !== 'POST')
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })

  if (req.body?.type === 'range' || req.body?.type === 'short_game') return createPractice(req, res)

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
