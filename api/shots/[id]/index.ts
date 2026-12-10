import { and, asc, eq, isNull } from 'drizzle-orm'
import { z } from 'zod'
import { CLUBS } from '../../../src/lib/clubs'
import { LIES, SHOT_RESULTS } from '../../../src/lib/schemas/shot'
import { db } from '../../../src/server/db'
import { clips, shotClips, shotTags, shots } from '../../../src/server/db/schema'
import { withAuth } from '../../../src/server/middleware/auth'
import { loadOwnedSession, loadRoundHoles, notDraft, param, recomputeHole } from '../../../src/server/services/shotService'
import { loadOwnedShot, tagDto } from '../../../src/server/services/tagService'

const editSchema = z.object({
  club: z.enum(CLUBS as [string, ...string[]]).nullish(),
  distanceYards: z.number().min(0).max(700).nullish(),
  lie: z.enum(LIES).nullish(),
  shotResult: z.enum(SHOT_RESULTS).nullish(),
  pinDistanceFeet: z.number().min(0).max(300).nullish(),
})

const n = (v: string | null) => (v === null ? null : Number(v))

async function detail(userId: string, shotId: string) {
  const shot = await loadOwnedShot(userId, shotId)
  if (!shot) return null
  const [links, tags, siblings, owner] = await Promise.all([
    db.select({ sc: shotClips, clip: clips }).from(shotClips).innerJoin(clips, eq(clips.id, shotClips.clipId)).where(and(eq(shotClips.shotId, shot.id), eq(clips.userId, userId))),
    db.select().from(shotTags).where(eq(shotTags.shotId, shot.id)).orderBy(asc(shotTags.createdAt)),
    db.select({ id: shots.id, shotNumber: shots.shotNumber }).from(shots).where(and(eq(shots.userId, userId), eq(shots.sessionId, shot.sessionId), shot.holeNumber === null ? isNull(shots.holeNumber) : eq(shots.holeNumber, shot.holeNumber), notDraft)).orderBy(asc(shots.shotNumber)),
    loadOwnedSession(userId, shot.sessionId),
  ])
  const at = siblings.findIndex((s) => s.id === shot.id)
  return {
    shot: {
      id: shot.id,
      sessionId: shot.sessionId,
      sessionType: owner?.type ?? 'round',
      shotType: shot.shotType,
      drill: shot.drill,
      swingThoughts: shot.swingThoughts,
      holeNumber: shot.holeNumber,
      shotNumber: shot.shotNumber,
      club: shot.club,
      distanceYards: n(shot.distanceYards),
      distanceSource: shot.distanceSource,
      lie: shot.lie,
      shotResult: shot.shotResult,
      pinDistanceFeet: n(shot.pinDistanceFeet),
      sgTotal: n(shot.sgTotal),
      sgOffTee: n(shot.sgOffTee),
      sgApproach: n(shot.sgApproach),
      sgAroundGreen: n(shot.sgAroundGreen),
      sgPutting: n(shot.sgPutting),
      sgSource: shot.sgSource,
      voiceTranscript: shot.voiceTranscript,
      entryMethod: shot.entryMethod,
      notes: shot.notes,
      prevShotId: siblings[at - 1]?.id ?? null,
      nextShotId: siblings[at + 1]?.id ?? null,
      clips: links.map(({ sc, clip }) => ({
        id: sc.id,
        clipId: clip.id,
        filename: clip.filename,
        blobUrl: clip.blobUrl,
        cameraAngle: clip.cameraAngle,
        durationSeconds: clip.durationSeconds,
        trimmedBlobUrl: sc.trimmedBlobUrl,
        arcOverlayBlobUrl: sc.arcOverlayBlobUrl,
        ballFlightData: sc.ballFlightData,
        cvProcessingStatus: sc.cvProcessingStatus,
        cvError: sc.cvError,
      })),
      tags: tags.map(tagDto),
    },
  }
}

export default withAuth(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'PUT') return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  const userId = req.user.id
  const id = param(req.query.id)
  if (req.method === 'PUT') {
    const parsed = editSchema.safeParse(req.body)
    if (!parsed.success) return res.status(400).json({ error: 'Invalid shot', code: 'VALIDATION_ERROR' })
    const shot = await loadOwnedShot(userId, id)
    if (!shot) return res.status(404).json({ error: 'Shot not found', code: 'NOT_FOUND' })
    const d = parsed.data
    await db
      .update(shots)
      .set({
        ...(d.club !== undefined && { club: d.club }),
        ...(d.lie !== undefined && { lie: d.lie }),
        ...(d.shotResult !== undefined && { shotResult: d.shotResult }),
        ...(d.distanceYards !== undefined && { distanceYards: d.distanceYards === null ? null : d.distanceYards.toFixed(1), ...(d.distanceYards !== n(shot.distanceYards) && { distanceSource: null }) }),
        ...(d.pinDistanceFeet !== undefined && { pinDistanceFeet: d.pinDistanceFeet === null ? null : d.pinDistanceFeet.toFixed(1) }),
      })
      .where(and(eq(shots.id, shot.id), eq(shots.userId, userId)))
    const session = await loadOwnedSession(userId, shot.sessionId)
    const hole = session && (await loadRoundHoles(session)).find((h) => h.number === shot.holeNumber)
    if (session && hole) await recomputeHole(userId, session, hole)
  }
  const out = await detail(userId, id)
  if (!out) return res.status(404).json({ error: 'Shot not found', code: 'NOT_FOUND' })
  return res.status(200).json(out)
})
