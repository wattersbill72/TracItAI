import { withAuth } from '../../../src/server/middleware/auth'
import { clipDto, loadOwnedClip } from '../../../src/server/services/clipService'
import { runClipPipeline, type Stage } from '../../../src/server/services/pipelineService'
import { param } from '../../../src/server/services/shotService'

/**
 * Runs the clip pipeline: GPMF, Whisper, Nova, confidence scoring. Synchronous (up to maxDuration);
 * the client calls it after /confirm and polls /status. Safe to retry: `?force=1` re-claims a stuck clip.
 * `?stage=transcribe|extract` re-runs from that stage.
 */
export default withAuth(async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  const userId = req.user.id
  const clip = await loadOwnedClip(userId, param(req.query.id))
  if (!clip) return res.status(404).json({ error: 'Clip not found', code: 'NOT_FOUND' })
  const q = param(req.query.stage)
  const stage: Stage = q === 'transcribe' || q === 'extract' ? q : 'all'
  const done = await runClipPipeline(userId, clip.id, stage, param(req.query.force) === '1')
  if (!done) return res.status(202).json({ clip: clipDto(clip), status: 'already_processing_or_done' })
  return res.status(200).json({ clip: clipDto(done) })
})
