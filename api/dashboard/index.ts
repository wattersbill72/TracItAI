import { and, desc, eq, gte, isNull, sql } from 'drizzle-orm'
import { db } from '../../src/server/db'
import { clarificationQueue, courses, holeSummaries, sessions } from '../../src/server/db/schema'
import { withAuth } from '../../src/server/middleware/auth'

export default withAuth(async (req, res) => {
  if (req.method !== 'GET')
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  const userId = req.user.id

  const recent = await db
    .select({
      id: sessions.id,
      date: sessions.sessionDate,
      type: sessions.type,
      course: courses.name,
      score: sql<number | null>`(select sum(h.score)::int from hole_summaries h where h.session_id = ${sessions.id} and h.user_id = ${userId})`,
    })
    .from(sessions)
    .leftJoin(courses, eq(courses.id, sessions.courseId))
    .where(and(eq(sessions.userId, userId), isNull(sessions.deletedAt)))
    .orderBy(desc(sessions.sessionDate), desc(sessions.createdAt))
    .limit(5)

  const [hole] = await db
    .select({
      fairwaysPlayed: sql<number>`count(${holeSummaries.fairwayHit})::int`,
      fairwaysHit: sql<number>`count(*) filter (where ${holeSummaries.fairwayHit})::int`,
      girPlayed: sql<number>`count(${holeSummaries.gir})::int`,
      girHit: sql<number>`count(*) filter (where ${holeSummaries.gir})::int`,
    })
    .from(holeSummaries)
    .innerJoin(sessions, eq(sessions.id, holeSummaries.sessionId))
    .where(and(eq(holeSummaries.userId, userId), eq(sessions.userId, userId), eq(sessions.type, 'round'), isNull(sessions.deletedAt)))

  const [avg] = await db.execute(sql`
    select avg(total)::float as avg from (
      select sum(h.score) as total from hole_summaries h
      join sessions s on s.id = h.session_id
      where h.user_id = ${userId} and s.user_id = ${userId} and s.deleted_at is null and s.type = 'round' and h.score is not null
      group by h.session_id
    ) t`).then((r) => r.rows as { avg: number | null }[])

  const monthStart = new Date()
  monthStart.setUTCDate(1)
  const [month] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(sessions)
    .where(and(eq(sessions.userId, userId), isNull(sessions.deletedAt), eq(sessions.type, 'round'), gte(sessions.sessionDate, monthStart.toISOString().slice(0, 10))))

  const [pending] = await db.select({ n: sql<number>`count(*)::int` }).from(clarificationQueue).where(and(eq(clarificationQueue.userId, userId), isNull(clarificationQueue.resolvedAt), sql`${clarificationQueue.clipId} in (select c.id from clips c join sessions s on s.id = c.session_id where s.user_id = ${userId} and s.deleted_at is null)`))

  const pct = (hit: number, played: number) => (played > 0 ? Math.round((hit / played) * 100) : null)
  return res.status(200).json({
    recentSessions: recent,
    pendingClipReviews: pending?.n ?? 0,
    stats: {
      firPct: pct(hole?.fairwaysHit ?? 0, hole?.fairwaysPlayed ?? 0),
      girPct: pct(hole?.girHit ?? 0, hole?.girPlayed ?? 0),
      avgScore: avg?.avg != null ? Math.round(avg.avg * 10) / 10 : null,
      roundsThisMonth: month?.n ?? 0,
    },
  })
})
