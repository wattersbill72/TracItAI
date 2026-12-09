import { and, count, desc, eq, inArray, isNotNull, isNull } from 'drizzle-orm'
import { db } from '../../../src/server/db'
import { clarificationQueue, clips, shotClips } from '../../../src/server/db/schema'
import { withAuth } from '../../../src/server/middleware/auth'
import { clipDto } from '../../../src/server/services/clipService'
import { loadOwnedSession, param } from '../../../src/server/services/shotService'

export default withAuth(async (req, res) => {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  const userId = req.user.id
  const session = await loadOwnedSession(userId, param(req.query.id))
  if (!session) return res.status(404).json({ error: 'Session not found', code: 'NOT_FOUND' })

  const rows = await db.select().from(clips).where(and(eq(clips.sessionId, session.id), eq(clips.userId, userId))).orderBy(desc(clips.createdAt))
  const ids = rows.map((c) => c.id)
  const [pending, linked] = ids.length
    ? await Promise.all([
        db.select().from(clarificationQueue).where(and(eq(clarificationQueue.userId, userId), inArray(clarificationQueue.clipId, ids), isNull(clarificationQueue.resolvedAt))).orderBy(clarificationQueue.confidence),
        db.select({ clipId: shotClips.clipId, n: count() }).from(shotClips).where(inArray(shotClips.clipId, ids)).groupBy(shotClips.clipId),
      ])
    : [[], []]
  const matchedShots = new Map(linked.map((l) => [l.clipId, l.n]))
  const needs = new Set(pending.map((p) => p.clipId))

  const list = rows.map((c) => ({ ...clipDto(c), matchedShots: matchedShots.get(c.id) ?? 0, needsReview: needs.has(c.id), matchedHole: c.holeNumber }))
  const failed = list.filter((c) => c.processingStatus === 'failed').length
  const processing = list.filter((c) => c.processingStatus === 'pending' || c.processingStatus === 'processing').length
  const needsReview = list.filter((c) => c.needsReview).length

  // Model accuracy: how often the suggestion matched what the user chose.
  const resolved = await db
    .select({ suggestedAngle: clarificationQueue.suggestedAngle, suggestedHole: clarificationQueue.suggestedHole, resolution: clarificationQueue.resolution })
    .from(clarificationQueue)
    .where(and(eq(clarificationQueue.userId, userId), isNotNull(clarificationQueue.resolvedAt)))
  const answered = resolved.filter((r) => (r.resolution as { cameraAngle?: string } | null)?.cameraAngle !== 'discard')
  const angleOk = answered.filter((r) => (r.resolution as { cameraAngle?: string }).cameraAngle === r.suggestedAngle).length
  const holeOk = answered.filter((r) => r.suggestedHole !== null && (r.resolution as { holeNumber?: number | null }).holeNumber === r.suggestedHole).length

  return res.status(200).json({
    total: list.length,
    uploaded: list.length,
    processing,
    matched: list.filter((c) => c.processingStatus === 'complete' && !c.needsReview && c.cameraAngle !== null && c.cameraAngle !== 'unknown').length,
    needsReview,
    failed,
    clips: list,
    review: pending.map((p) => ({
      id: p.id,
      clipId: p.clipId,
      filename: rows.find((c) => c.id === p.clipId)?.filename ?? '',
      suggestedAngle: p.suggestedAngle,
      suggestedHole: p.suggestedHole,
      confidence: p.confidence === null ? null : Number(p.confidence),
      priority: (p.signals as { priority?: string } | null)?.priority ?? 'normal',
      breakdown: (p.signals as { breakdown?: unknown } | null)?.breakdown ?? [],
    })),
    accuracy: {
      resolved: answered.length,
      angle: answered.length ? angleOk / answered.length : null,
      hole: answered.length ? holeOk / answered.length : null,
    },
  })
})
