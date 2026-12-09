import { count, eq, sql } from 'drizzle-orm'
import { db } from '../../src/server/db'
import { users, waitlist } from '../../src/server/db/schema'
import { withAdmin } from '../../src/server/middleware/auth'

type Row = Record<string, unknown>

function fillDays(rows: { date: string; count: number }[], days: number) {
  const byDate = new Map(rows.map((r) => [r.date, r.count]))
  const out: { date: string; count: number }[] = []
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10)
    out.push({ date: d, count: byDate.get(d) ?? 0 })
  }
  return out
}

export default withAdmin(async (req, res) => {
  if (req.method !== 'GET')
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })

  const range = Number(Array.isArray(req.query.range) ? req.query.range[0] : req.query.range ?? 30)
  if (![7, 30, 90].includes(range))
    return res.status(400).json({ error: 'range must be 7, 30 or 90', code: 'VALIDATION_ERROR' })

  const since = sql`now() - make_interval(days => ${range})`
  const day = sql`to_char(created_at at time zone 'UTC', 'YYYY-MM-DD')`
  const rows = async (q: ReturnType<typeof sql>) => (await db.execute(q)).rows as Row[]

  const [totalUsers] = await db.select({ n: count() }).from(users)
  const [waitlistSize] = await db.select({ n: count() }).from(waitlist).where(eq(waitlist.status, 'pending'))
  const [active] = await rows(sql`select count(distinct user_id)::int as n from telemetry_events where user_id is not null and created_at > now() - interval '7 days'`)
  const [imported] = await rows(sql`select count(*)::int as n from telemetry_events where event_type = 'round.import_completed' and created_at > ${since}`)

  const dau = await rows(sql`select ${day} as date, count(distinct user_id)::int as count from telemetry_events where event_type = 'auth.login' and user_id is not null and created_at > ${since} group by 1`)
  const perDay = await rows(sql`select ${day} as date, count(*)::int as count from telemetry_events where event_type = 'round.import_completed' and created_at > ${since} group by 1`)
  const [cv] = await rows(sql`select count(*) filter (where event_type = 'cv.job_completed')::int as completed, count(*) filter (where event_type = 'cv.job_failed')::int as failed from telemetry_events where created_at > now() - interval '30 days'`)
  const topErrors = await rows(sql`select properties->>'path' as path, properties->>'code' as code, count(*)::int as count from telemetry_events where event_type = 'api.error' and created_at > now() - interval '30 days' group by 1, 2 order by count desc limit 20`)
  const recentErrors = await rows(sql`select properties->>'path' as path, properties->>'code' as code, created_at as "createdAt" from telemetry_events where event_type = 'api.error' order by created_at desc limit 50`)

  return res.status(200).json({
    summary: {
      totalUsers: totalUsers.n,
      activeThisWeek: Number(active?.n ?? 0),
      roundsImported: Number(imported?.n ?? 0),
      waitlistSize: waitlistSize.n,
    },
    dau: fillDays(dau as { date: string; count: number }[], range),
    roundsPerDay: fillDays(perDay as { date: string; count: number }[], range),
    cvJobStats: { completed: Number(cv?.completed ?? 0), failed: Number(cv?.failed ?? 0) },
    topErrors,
    recentErrors,
  })
})
