import { and, eq } from 'drizzle-orm'
import { db } from '../db'
import { clips } from '../db/schema'
import { UUID_RE } from './courseService'

type ClipRow = typeof clips.$inferSelect

export const MAX_CLIP_BYTES = 4 * 1024 * 1024 * 1024

/** MP4 / MOV containers start with a size field then the ASCII box type `ftyp`. */
export function isMp4Header(b: Uint8Array): boolean {
  return b.length >= 8 && b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70
}

export const isMp4Filename = (name: string) => /\.mp4$/i.test(name)

/** The caller's own clip, or null. Every clip route goes through here. */
export async function loadOwnedClip(userId: string, id: string): Promise<ClipRow | null> {
  if (!UUID_RE.test(id)) return null
  const [c] = await db.select().from(clips).where(and(eq(clips.id, id), eq(clips.userId, userId))).limit(1)
  return c ?? null
}

export const num = (v: string | null) => (v === null ? null : Number(v))

export function clipDto(c: ClipRow) {
  return {
    id: c.id,
    filename: c.filename,
    blobUrl: c.blobUrl,
    processingStatus: c.processingStatus,
    gpmfStatus: c.gpmfStatus,
    transcriptStatus: c.transcriptStatus,
    metadataStatus: c.metadataStatus,
    cameraAngle: c.cameraAngle,
    angleConfidence: num(c.angleConfidence),
    holeNumber: c.holeNumber,
    processingError: c.processingError,
  }
}
