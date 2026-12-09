import { del, head } from '@vercel/blob'
import { z } from 'zod'
import { env } from '../../src/lib/env'
import { db } from '../../src/server/db'
import { clips } from '../../src/server/db/schema'
import { withAuth } from '../../src/server/middleware/auth'
import { MAX_CLIP_BYTES, clipDto, isMp4Filename, isMp4Header, loadOwnedClip } from '../../src/server/services/clipService'
import { loadOwnedSession } from '../../src/server/services/shotService'
import { recordEvent } from '../../src/server/services/telemetryService'

const bodySchema = z.object({
  clipId: z.string().uuid(),
  blobUrl: z.string().url().max(2000),
  sessionId: z.string().uuid(),
  filename: z.string().trim().min(1).max(255),
})

/** Registers an uploaded clip. Re-validates the blob server-side (path, size, content type, MP4 magic bytes). */
export default withAuth(async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })
  const parsed = bodySchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Invalid clip details', code: 'VALIDATION_ERROR' })
  const { clipId, blobUrl, sessionId, filename } = parsed.data
  const userId = req.user.id

  const existing = await loadOwnedClip(userId, clipId)
  if (existing) return res.status(200).json({ clip: clipDto(existing) }) // idempotent retry

  if (!isMp4Filename(filename)) return res.status(400).json({ error: 'Only MP4 files are accepted', code: 'INVALID_FILE_TYPE' })
  const session = await loadOwnedSession(userId, sessionId)
  if (!session) return res.status(404).json({ error: 'Round not found', code: 'NOT_FOUND' })

  const url = new URL(blobUrl)
  if (url.protocol !== 'https:' || !url.hostname.endsWith('.blob.vercel-storage.com'))
    return res.status(400).json({ error: 'Invalid blob URL', code: 'VALIDATION_ERROR' })
  if (!decodeURIComponent(url.pathname).startsWith(`/clips/${userId}/${clipId}/`))
    return res.status(400).json({ error: 'Blob does not belong to this clip', code: 'VALIDATION_ERROR' })

  const reject = async (message: string, code: string) => {
    await del(blobUrl, { token: env.BLOB_READ_WRITE_TOKEN }).catch(() => undefined)
    return res.status(400).json({ error: message, code })
  }
  const meta = await head(blobUrl, { token: env.BLOB_READ_WRITE_TOKEN }).catch(() => null)
  if (!meta) return res.status(400).json({ error: 'Upload not found', code: 'UPLOAD_NOT_FOUND' })
  if (meta.contentType !== 'video/mp4') return reject('Only MP4 files are accepted', 'INVALID_FILE_TYPE')
  if (meta.size > MAX_CLIP_BYTES) return reject('File is larger than 4 GB', 'FILE_TOO_LARGE')
  const first = await fetch(blobUrl, { headers: { Range: 'bytes=0-15' } }).then(async (r) => new Uint8Array(await r.arrayBuffer())).catch(() => new Uint8Array())
  if (!isMp4Header(first)) return reject('File is not a valid MP4', 'INVALID_FILE_TYPE')

  const [clip] = await db
    .insert(clips)
    .values({ id: clipId, userId, sessionId, blobUrl, filename, fileSizeBytes: meta.size, processingStatus: 'pending' })
    .returning()
  await recordEvent({ eventType: 'clip.uploaded', userId, properties: { sizeMb: Math.round(meta.size / 1_048_576) } })
  return res.status(201).json({ clip: clipDto(clip) })
})
