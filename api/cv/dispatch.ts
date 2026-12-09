import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { env } from '../../src/lib/env'
import { db } from '../../src/server/db'
import { shotClips } from '../../src/server/db/schema'
import { withAuth } from '../../src/server/middleware/auth'
import { loadOwnedShotClip } from '../../src/server/services/cvAccess'
import { recordEvent } from '../../src/server/services/telemetryService'

const bodySchema = z.object({ shotClipId: z.string().uuid() })

export default withAuth(async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  const parsed = bodySchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Invalid request', code: 'VALIDATION_ERROR' })
  const userId = req.user.id
  const row = await loadOwnedShotClip(userId, parsed.data.shotClipId)
  if (!row) return res.status(404).json({ error: 'Clip not found', code: 'NOT_FOUND' })
  if (!env.MODAL_DISPATCH_URL) return res.status(503).json({ error: 'Video analysis is not configured yet', code: 'CV_NOT_CONFIGURED' })
  const angle = row.clip.cameraAngle
  if (angle !== 'dtl' && angle !== 'face_on') return res.status(400).json({ error: 'Set the camera angle first', code: 'ANGLE_UNKNOWN' })
  if (row.sc.cvProcessingStatus === 'queued' || row.sc.cvProcessingStatus === 'processing')
    return res.status(202).json({ jobId: row.sc.cvJobId, status: 'dispatched' })

  try {
    const r = await fetch(env.MODAL_DISPATCH_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Modal-Key': env.MODAL_TOKEN_ID, 'Modal-Secret': env.MODAL_TOKEN_SECRET },
      body: JSON.stringify({
        clip_url: row.clip.blobUrl,
        camera_angle: angle,
        shot_clip_id: row.sc.id,
        callback_url: `${env.APP_URL}/api/cv/callback`,
        auth_token: env.MODAL_CALLBACK_SECRET,
      }),
      signal: AbortSignal.timeout(20_000),
    })
    if (!r.ok) throw new Error(`Modal responded ${r.status}`)
    const { job_id: jobId } = (await r.json()) as { job_id?: string }
    await db.update(shotClips).set({ cvProcessingStatus: 'queued', cvJobId: jobId ?? null, cvError: null }).where(eq(shotClips.id, row.sc.id))
    await recordEvent({ eventType: 'cv.job_dispatched', userId, properties: { shotClipId: row.sc.id, angle } })
    return res.status(202).json({ jobId: jobId ?? null, status: 'dispatched' })
  } catch {
    await db.update(shotClips).set({ cvProcessingStatus: 'failed', cvError: 'Could not reach the analysis service' }).where(eq(shotClips.id, row.sc.id))
    return res.status(502).json({ error: 'Could not start video analysis. Try again.', code: 'CV_DISPATCH_FAILED' })
  }
})
