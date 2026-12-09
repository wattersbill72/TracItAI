import type { VercelRequest, VercelResponse } from '@vercel/node'
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client'
import { env } from '../../src/lib/env'
import { withAuth } from '../../src/server/middleware/auth'
import { MAX_CLIP_BYTES, isMp4Filename } from '../../src/server/services/clipService'
import { UUID_RE } from '../../src/server/services/courseService'
import { loadOwnedSession } from '../../src/server/services/shotService'

/**
 * Vercel Blob client-upload handshake. The browser calls `upload()` with this route as `handleUploadUrl`;
 * we authenticate the user, validate the request, and return a short-lived scoped token so the video goes
 * straight from the browser to Blob and never through a function.
 * Pathname must be `clips/<userId>/<clipId>/<name>.mp4`; payload is `{ sessionId, fileSizeBytes }`.
 */
const authed = withAuth(async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  const userId = req.user.id
  try {
    const json = await handleUpload({
      body: req.body as HandleUploadBody,
      request: req,
      token: env.BLOB_READ_WRITE_TOKEN,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const parts = pathname.split('/')
        const [root, owner, clipId, name] = parts
        if (parts.length !== 4 || root !== 'clips' || owner !== userId || !UUID_RE.test(clipId ?? '') || !name)
          throw new UploadError('Invalid upload path', 'VALIDATION_ERROR')
        if (!isMp4Filename(name)) throw new UploadError('Only MP4 files are accepted', 'INVALID_FILE_TYPE')
        let payload: { sessionId?: unknown; fileSizeBytes?: unknown } = {}
        try {
          payload = JSON.parse(clientPayload ?? '{}')
        } catch {
          throw new UploadError('Invalid upload request', 'VALIDATION_ERROR')
        }
        const size = Number(payload.fileSizeBytes)
        if (!Number.isFinite(size) || size <= 0) throw new UploadError('File is empty', 'VALIDATION_ERROR')
        if (size > MAX_CLIP_BYTES) throw new UploadError('File is larger than 4 GB', 'FILE_TOO_LARGE')
        if (typeof payload.sessionId !== 'string' || !(await loadOwnedSession(userId, payload.sessionId)))
          throw new UploadError('Round not found', 'NOT_FOUND')
        return {
          allowedContentTypes: ['video/mp4'],
          maximumSizeInBytes: MAX_CLIP_BYTES,
          addRandomSuffix: true,
          validUntil: Date.now() + 60 * 60 * 1000,
          tokenPayload: JSON.stringify({ userId, sessionId: payload.sessionId }),
        }
      },
    })
    return res.status(200).json(json)
  } catch (e) {
    if (e instanceof UploadError) return res.status(e.code === 'NOT_FOUND' ? 404 : 400).json({ error: e.message, code: e.code })
    throw e
  }
})

class UploadError extends Error {
  constructor(
    message: string,
    public readonly code: string,
  ) {
    super(message)
  }
}

/**
 * Blob also POSTs `blob.upload-completed` here with no user token. We do all database work in `/confirm`,
 * so that callback is acknowledged without auth and ignored.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === 'POST' && (req.body as { type?: string } | undefined)?.type === 'blob.upload-completed')
    return res.status(200).json({ ok: true })
  return authed(req, res)
}
