import type { VercelRequest, VercelResponse } from '@vercel/node'
import runProcess from './process'

/** Re-runs Nova extraction and classification on the stored transcript (Issues 025 and 030). */
export default function handler(req: VercelRequest, res: VercelResponse) {
  req.query.stage = 'extract'
  return runProcess(req, res)
}
