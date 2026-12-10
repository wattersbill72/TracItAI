import { randomUUID } from 'node:crypto'
import { and, asc, desc, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm'
import { db } from '../db'
import { clarificationQueue, clips, courses, sessions, shotClips, shots } from '../db/schema'
import { buildLearnedProfile, scoreClipAssignment } from './confidenceService'
import { clipDto, num } from './clipService'
import { extractGpmf, classifyAngleFromName, urlSource } from './gpmf'
import { extractShots, type ExtractedShot, type RoundContext } from './novaService'
import { loadRoundHoles } from './shotService'
import { recordEvent } from './telemetryService'
import { extractAudio, transcribe } from './transcriptionService'

type ClipRow = typeof clips.$inferSelect
export type Stage = 'all' | 'transcribe' | 'extract'

const msg = (e: unknown) => (e instanceof Error ? e.message : 'Unknown error').slice(0, 300)

async function patch(clipId: string, userId: string, set: Partial<typeof clips.$inferInsert>) {
  const [row] = await db.update(clips).set(set).where(and(eq(clips.id, clipId), eq(clips.userId, userId))).returning()
  return row
}

/** Stage A: camera name, capture time and gyro. Never fails the pipeline. */
async function stageGpmf(c: ClipRow): Promise<ClipRow> {
  await patch(c.id, c.userId, { gpmfStatus: 'processing' })
  try {
    const r = await extractGpmf(await urlSource(c.blobUrl))
    const named = classifyAngleFromName(r.deviceName)
    return await patch(c.id, c.userId, {
      gpmfStatus: r.deviceName || r.captureTimestamp ? 'complete' : 'skipped',
      gpmfDeviceName: r.deviceName,
      captureTimestamp: r.captureTimestamp,
      gyroOrientation: r.gyroRest,
      gpsLat: r.gpsFirstPoint?.lat ?? null,
      gpsLon: r.gpsFirstPoint?.lon ?? null,
      gpsDop: r.gpsDop,
      gpsFix: r.gpsFix,
      cameraAngle: named.angle,
      angleConfidence: named.confidence.toFixed(3),
    })
  } catch {
    return patch(c.id, c.userId, { gpmfStatus: 'skipped' })
  }
}

/** Stage B: audio -> Amazon Transcribe. Silence is a valid result. */
async function stageTranscribe(c: ClipRow): Promise<ClipRow> {
  await patch(c.id, c.userId, { transcriptStatus: 'processing' })
  const t = await transcribe(await extractAudio(c.blobUrl))
  return patch(c.id, c.userId, {
    transcript: t.text,
    transcriptConfidence: t.confidence.toFixed(3),
    transcriptWords: t.words,
    durationSeconds: t.durationSeconds === null ? c.durationSeconds : Math.round(t.durationSeconds),
    transcriptStatus: 'complete',
  })
}

async function roundContext(c: ClipRow): Promise<RoundContext | null> {
  if (!c.sessionId) return null
  const [s] = await db.select().from(sessions).where(and(eq(sessions.id, c.sessionId), eq(sessions.userId, c.userId))).limit(1)
  if (!s) return null
  const holes = await loadRoundHoles(s)
  const [course] = s.courseId ? await db.select({ name: courses.name }).from(courses).where(and(eq(courses.id, s.courseId), eq(courses.createdBy, c.userId))).limit(1) : []
  const practice = s.type !== 'round'
  return {
    practice,
    courseName: practice ? (s.type === 'range' ? 'Driving range' : 'Short game practice area') : (course?.name ?? 'Unknown course'),
    sessionDate: s.sessionDate,
    teeName: s.teeUsed ?? 'Unknown',
    teeYards: holes.every((h) => h.yards) ? holes.reduce((a, h) => a + (h.yards ?? 0), 0) : null,
    holes: holes.map((h) => ({ hole: h.number, par: h.par, yards: h.yards })),
  }
}

/** Stage C: Nova -> draft shots (replacing any earlier unreviewed drafts for this clip). */
async function stageExtract(c: ClipRow): Promise<{ clip: ClipRow; shots: ExtractedShot[] }> {
  await patch(c.id, c.userId, { metadataStatus: 'processing' })
  const transcript = c.transcript ?? ''
  const ctx = transcript.trim() ? await roundContext(c) : null
  const extracted = ctx ? await extractShots(ctx, transcript) : []
  const drafts = and(eq(shots.clipId, c.id), eq(shots.userId, c.userId), eq(shots.entryMethod, 'voice'), isNull(shots.userConfirmed))
  const del = db.delete(shots).where(drafts)
  const inserts = extracted.map((x) =>
    db.insert(shots).values({
      id: randomUUID(),
      userId: c.userId,
      sessionId: c.sessionId as string,
      clipId: c.id,
      holeNumber: x.hole,
      shotNumber: x.shotNumber,
      club: x.club,
      distanceYards: x.distanceYards === null ? null : x.distanceYards.toFixed(1),
      lie: x.lie,
      shotResult: x.shotResult,
      conditions: x.conditions,
      swingThoughts: x.swingThoughts,
      confidence: x.confidence.toFixed(3),
      voiceTranscript: transcript,
      entryMethod: 'voice',
      userConfirmed: null,
      sgSource: 'calculated',
    }),
  )
  await db.batch([del, ...inserts] as unknown as Parameters<typeof db.batch>[0])
  const clip = await patch(c.id, c.userId, { metadataStatus: transcript.trim() ? 'complete' : 'skipped' })
  if (extracted.length) await recordEvent({ eventType: 'round.shot_entry_voice', userId: c.userId, properties: { roundId: c.sessionId, shotCount: extracted.length } })
  return { clip, shots: extracted }
}

/** Stage D: combine signals, then auto-match or queue for the user. */
async function stageClassify(c: ClipRow, extracted: ExtractedShot[]): Promise<ClipRow> {
  const sessionId = c.sessionId as string
  const holeCounts = new Map<number, number>()
  for (const x of extracted) if (x.hole) holeCounts.set(x.hole, (holeCounts.get(x.hole) ?? 0) + 1)
  const transcriptHole = [...holeCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
  const transcriptShotNum = extracted.find((x) => x.hole === transcriptHole && x.shotNumber)?.shotNumber ?? null
  const transcriptConfidence = extracted.length ? extracted.reduce((a, x) => a + x.confidence, 0) / extracted.length : 1

  const resolved = await db
    .select({ signals: clarificationQueue.signals, resolution: clarificationQueue.resolution })
    .from(clarificationQueue)
    .where(and(eq(clarificationQueue.userId, c.userId), isNotNull(clarificationQueue.resolvedAt), eq(clarificationQueue.learnFromResolution, true)))
    .orderBy(desc(clarificationQueue.resolvedAt))
    .limit(200)
  const neighborRows = await db
    .select({ ts: clips.captureTimestamp, hole: clips.holeNumber })
    .from(clips)
    .where(and(eq(clips.userId, c.userId), eq(clips.sessionId, sessionId), isNotNull(clips.holeNumber), isNotNull(clips.captureTimestamp), sql`${clips.id} <> ${c.id}`))
  const [s] = await db.select({ d: sessions.sessionDate, type: sessions.type }).from(sessions).where(and(eq(sessions.id, sessionId), eq(sessions.userId, c.userId))).limit(1)

  const r = scoreClipAssignment({
    gpmfDeviceName: c.gpmfDeviceName,
    gyroOrientation: Array.isArray(c.gyroOrientation) ? (c.gyroOrientation as number[]) : null,
    transcriptHole,
    transcriptShotNum,
    transcriptConfidence,
    captureTimestamp: c.captureTimestamp,
    sessionDate: new Date(`${s?.d ?? new Date().toISOString().slice(0, 10)}T00:00:00Z`),
    learned: buildLearnedProfile(resolved),
    neighbors: neighborRows.map((n) => ({ timestamp: n.ts as Date, hole: n.hole as number })),
  })

  const draftRows = await db
    .select({ id: shots.id, holeNumber: shots.holeNumber, shotNumber: shots.shotNumber })
    .from(shots)
    .where(and(eq(shots.clipId, c.id), eq(shots.userId, c.userId)))
    .orderBy(asc(shots.shotNumber))
  await db.delete(clarificationQueue).where(and(eq(clarificationQueue.clipId, c.id), eq(clarificationQueue.userId, c.userId), isNull(clarificationQueue.resolvedAt)))

  const angle = r.angleClassification
  const base = { cameraAngle: angle, angleConfidence: r.angleConfidence.toFixed(3) }
  // Practice sessions have no holes to assign, so a clip is never queued for review; the signals still classify the camera angle.
  if (r.action === 'auto_match' || s?.type !== 'round') {
    if (draftRows.length) {
      await db.delete(shotClips).where(and(eq(shotClips.clipId, c.id), inArray(shotClips.shotId, draftRows.map((d) => d.id))))
      await db.insert(shotClips).values(draftRows.map((d) => ({ shotId: d.id, clipId: c.id })))
    }
    return patch(c.id, c.userId, { ...base, holeNumber: s?.type === 'round' ? r.holeAssignment : null })
  }
  await db.insert(clarificationQueue).values({
    userId: c.userId,
    clipId: c.id,
    signals: {
      breakdown: r.signals,
      gpmfDeviceName: c.gpmfDeviceName,
      gyroOrientation: c.gyroOrientation,
      priority: r.action === 'high_priority_review' ? 'high' : 'normal',
    },
    suggestedAngle: angle,
    suggestedHole: r.holeAssignment,
    suggestedShots: draftRows,
    confidence: r.overallScore.toFixed(3),
  })
  return patch(c.id, c.userId, { ...base, holeNumber: null })
}

/**
 * Runs the clip pipeline. Returns null when another run already owns the clip.
 * `all` is resumable (finished stages are skipped); `transcribe` and `extract` force a re-run of that stage onward.
 */
export async function runClipPipeline(userId: string, clipId: string, stage: Stage = 'all', force = false): Promise<ClipRow | null> {
  const claimable = force || stage !== 'all' ? sql`true` : inArray(clips.processingStatus, ['pending', 'failed'])
  const [claimed] = await db
    .update(clips)
    .set({ processingStatus: 'processing', processingError: null })
    .where(and(eq(clips.id, clipId), eq(clips.userId, userId), claimable))
    .returning()
  if (!claimed) return null

  let clip = claimed
  try {
    if (!clip.sessionId) throw new Error('Clip is not attached to a round')
    const done = (s: string) => s === 'complete' || s === 'skipped'
    if (stage === 'all' && !done(clip.gpmfStatus)) clip = await stageGpmf(clip)
    if (stage === 'transcribe' || (stage === 'all' && !done(clip.transcriptStatus))) clip = await stageTranscribe(clip)
    const out = await stageExtract(clip)
    clip = await stageClassify(out.clip, out.shots)
    return await patch(clip.id, userId, { processingStatus: 'complete' })
  } catch (e) {
    const failedStage = clip.transcriptStatus !== 'complete' ? { transcriptStatus: 'failed' } : { metadataStatus: 'failed' }
    return patch(clipId, userId, { processingStatus: 'failed', processingError: msg(e), ...failedStage })
  }
}

export { clipDto, num }
