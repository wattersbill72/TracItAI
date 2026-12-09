import { put } from '@vercel/blob'
import { and, eq, inArray, isNull } from 'drizzle-orm'
import { z } from 'zod'
import { env } from '../../lib/env'
import { db } from '../db'
import { shotClips, shotTags, shots } from '../db/schema'
import { recordEvent } from './telemetryService'

export const cvAttributeSchema = z.object({
  category: z.enum(['ball_flight', 'setup', 'mechanics']),
  tagKey: z.string().trim().min(1).max(60),
  tagValue: z.string().trim().min(1).max(80),
  measuredValue: z.string().max(80).nullish(),
  confidence: z.number().min(0).max(1),
})

export const callbackSchema = z.object({
  shotClipId: z.string().uuid(),
  status: z.enum(['complete', 'failed']),
  cameraAngle: z.enum(['dtl', 'face_on']).optional(),
  ballFlightData: z.array(z.record(z.string(), z.unknown())).max(2000).nullish(),
  poseLandmarks: z.array(z.record(z.string(), z.unknown())).max(2000).nullish(),
  attributes: z.array(cvAttributeSchema).max(40).nullish(),
  arcOverlayPngBase64: z.string().max(3_000_000).nullish(),
  error: z.string().max(500).nullish(),
})
export type CvCallback = z.infer<typeof callbackSchema>

/**
 * Applies a Modal result: stores pose and ball data, replaces the shot's unreviewed auto_cv tags with the new
 * measurements (anything the user already accepted or rejected is kept), uploads the arc overlay, and marks the job done.
 */
export async function applyCvResult(cb: CvCallback): Promise<'applied' | 'not_found'> {
  const [sc] = await db.select().from(shotClips).where(eq(shotClips.id, cb.shotClipId)).limit(1)
  if (!sc) return 'not_found'
  const [shot] = await db.select({ id: shots.id, userId: shots.userId }).from(shots).where(eq(shots.id, sc.shotId)).limit(1)
  if (!shot) return 'not_found'

  if (cb.status === 'failed') {
    await db.update(shotClips).set({ cvProcessingStatus: 'failed', cvError: cb.error ?? 'Processing failed', cvCompletedAt: new Date() }).where(eq(shotClips.id, sc.id))
    await recordEvent({ eventType: 'cv.job_failed', userId: shot.userId, properties: { shotClipId: sc.id } })
    return 'applied'
  }

  let arcUrl: string | null = null
  if (cb.arcOverlayPngBase64) {
    const png = Buffer.from(cb.arcOverlayPngBase64, 'base64')
    if (png.length > 8 && png[0] === 0x89 && png[1] === 0x50) {
      const blob = await put(`arc-overlays/${sc.id}.png`, png, { access: 'public', contentType: 'image/png', addRandomSuffix: false, allowOverwrite: true, token: env.BLOB_READ_WRITE_TOKEN })
      arcUrl = blob.url
    }
  }

  const set: Partial<typeof shotClips.$inferInsert> = { cvProcessingStatus: 'complete', cvError: null, cvCompletedAt: new Date() }
  if (cb.ballFlightData) set.ballFlightData = cb.ballFlightData
  if (cb.poseLandmarks) {
    if (cb.cameraAngle === 'dtl') set.poseLandmarksDtl = cb.poseLandmarks
    else set.poseLandmarksFo = cb.poseLandmarks
  }
  if (arcUrl) set.arcOverlayBlobUrl = arcUrl
  const attrs = cb.attributes ?? []
  const clearOld = db.delete(shotTags).where(and(eq(shotTags.shotId, shot.id), eq(shotTags.source, 'auto_cv'), isNull(shotTags.userConfirmed), inArray(shotTags.tagKey, attrs.map((a) => a.tagKey))))
  const writes = [
    db.update(shotClips).set(set).where(eq(shotClips.id, sc.id)),
    ...(attrs.length
      ? [
          clearOld,
          db.insert(shotTags).values(
            attrs.map((a) => ({ shotId: shot.id, tagCategory: a.category, tagKey: a.tagKey, tagValue: a.tagValue, measuredValue: a.measuredValue ?? null, source: 'auto_cv' as const, confidence: a.confidence.toFixed(3) })),
          ),
        ]
      : []),
  ]
  await db.batch(writes as unknown as Parameters<typeof db.batch>[0])
  await recordEvent({ eventType: 'cv.job_completed', userId: shot.userId, properties: { shotClipId: sc.id, tags: attrs.length } })
  return 'applied'
}
