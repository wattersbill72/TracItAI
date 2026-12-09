import type { VercelRequest, VercelResponse } from '@vercel/node'
import runProcess from './process'

/** Re-runs transcription, then extraction and classification (Issue 029). */
export default function handler(req: VercelRequest, res: VercelResponse) {
  req.query.stage = 'transcribe'
  return runProcess(req, res)
}
