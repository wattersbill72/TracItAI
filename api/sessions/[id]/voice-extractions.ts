import { withAuth } from '../../../src/server/middleware/auth'
import { loadDrafts } from '../../../src/server/services/draftService'
import { loadOwnedSession, param } from '../../../src/server/services/shotService'

/** The same unreviewed drafts as /draft-shots, grouped by clip for the review panel. */
export default withAuth(async (req, res) => {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  const session = await loadOwnedSession(req.user.id, param(req.query.id))
  if (!session) return res.status(404).json({ error: 'Session not found', code: 'NOT_FOUND' })
  const byClip = new Map<string, { clipId: string; clipFilename: string | null; shots: unknown[] }>()
  for (const d of await loadDrafts(req.user.id, session.id)) {
    const key = d.clipId ?? 'none'
    const g = byClip.get(key) ?? { clipId: key, clipFilename: d.clipFilename, shots: [] }
    g.shots.push({
      id: d.id, hole: d.holeNumber, shotNumber: d.shotNumber, club: d.club, distanceYards: d.distanceYards, lie: d.lie,
      shotResult: d.shotResult, conditions: d.conditions, swingThoughts: d.swingThoughts, confidence: d.confidence, transcript: d.voiceTranscript,
    })
    byClip.set(key, g)
  }
  return res.status(200).json({ extractions: [...byClip.values()] })
})
