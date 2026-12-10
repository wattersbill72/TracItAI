import { and, asc, eq, inArray } from 'drizzle-orm'
import { db } from '../../../../../src/server/db'
import { clips, courseTees, holeSummaries, shotClips, shotTags, shots } from '../../../../../src/server/db/schema'
import { withAuth } from '../../../../../src/server/middleware/auth'
import { loadOwnedSession, loadRoundHoles, notDraft, param, shotDto } from '../../../../../src/server/services/shotService'

export default withAuth(async (req, res) => {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  const userId = req.user.id
  const session = await loadOwnedSession(userId, param(req.query.id))
  if (!session) return res.status(404).json({ error: 'Session not found', code: 'NOT_FOUND' })
  const n = Number(param(req.query.n))
  const holes = await loadRoundHoles(session)
  const hole = holes.find((h) => h.number === n)
  if (!Number.isInteger(n) || !hole) return res.status(404).json({ error: 'Hole not found', code: 'NOT_FOUND' })

  const [summary] = await db.select().from(holeSummaries).where(and(eq(holeSummaries.userId, userId), eq(holeSummaries.sessionId, session.id), eq(holeSummaries.holeNumber, n))).limit(1)
  const shotRows = await db.select().from(shots).where(and(eq(shots.userId, userId), eq(shots.sessionId, session.id), eq(shots.holeNumber, n), notDraft)).orderBy(asc(shots.shotNumber))
  const ids = shotRows.map((s) => s.id)
  const [tagRows, linkRows] = ids.length
    ? await Promise.all([
        db.select({ shotId: shotTags.shotId, userConfirmed: shotTags.userConfirmed }).from(shotTags).where(inArray(shotTags.shotId, ids)),
        db.select({ shotId: shotClips.shotId, clip: clips }).from(shotClips).innerJoin(clips, eq(clips.id, shotClips.clipId)).where(and(inArray(shotClips.shotId, ids), eq(clips.userId, userId))),
      ])
    : [[], []]
  const clipRows = await db.select().from(clips).where(and(eq(clips.userId, userId), eq(clips.sessionId, session.id), eq(clips.holeNumber, n)))
  const hasClip = new Set(linkRows.map((l) => l.shotId))

  const sg = { total: 0, offTee: 0, approach: 0, aroundGreen: 0, putting: 0 }
  for (const s of shotRows) {
    sg.total += Number(s.sgTotal ?? 0)
    sg.offTee += Number(s.sgOffTee ?? 0)
    sg.approach += Number(s.sgApproach ?? 0)
    sg.aroundGreen += Number(s.sgAroundGreen ?? 0)
    sg.putting += Number(s.sgPutting ?? 0)
  }
  const [tee] = session.teeId ? await db.select({ name: courseTees.teeName }).from(courseTees).where(eq(courseTees.id, session.teeId)).limit(1) : []
  const prev = holes.find((h) => h.number === n - 1)
  const next = holes.find((h) => h.number === n + 1)
  return res.status(200).json({
    hole: {
      number: hole.number,
      courseId: session.courseId,
      teeName: tee?.name ?? null,
      par: hole.par,
      yards: hole.yards,
      summary: summary ? { score: summary.score, fairwayHit: summary.fairwayHit, fairwayMissDirection: summary.fairwayMissDirection, gir: summary.gir, putts: summary.putts, penaltyStrokes: summary.penaltyStrokes } : null,
      shots: shotRows.map((s) => ({
        ...shotDto(s),
        tagCount: tagRows.filter((t) => t.shotId === s.id && t.userConfirmed !== false).length,
        hasUnconfirmedTags: tagRows.some((t) => t.shotId === s.id && t.userConfirmed === null),
        hasClip: hasClip.has(s.id),
      })),
      clips: [...new Map([...clipRows, ...linkRows.map((l) => l.clip)].map((c) => [c.id, c])).values()].map((c) => ({ id: c.id, filename: c.filename, cameraAngle: c.cameraAngle, durationSeconds: c.durationSeconds })),
      sgSummary: Object.fromEntries(Object.entries(sg).map(([k, v]) => [k, Math.round(v * 1000) / 1000])),
      prevHole: prev?.number ?? null,
      nextHole: next?.number ?? null,
    },
  })
})
