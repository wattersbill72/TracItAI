import { and, eq } from 'drizzle-orm'
import { db } from '../db'
import { clips, shotClips, shots } from '../db/schema'
import { UUID_RE } from './courseService'

/** A shot_clip owned by `userId` (through its shot), with the clip's blob URL and angle. */
export async function loadOwnedShotClip(userId: string, shotClipId: string) {
  if (!UUID_RE.test(shotClipId)) return null
  const [row] = await db
    .select({ sc: shotClips, clip: clips })
    .from(shotClips)
    .innerJoin(shots, eq(shots.id, shotClips.shotId))
    .innerJoin(clips, eq(clips.id, shotClips.clipId))
    .where(and(eq(shotClips.id, shotClipId), eq(shots.userId, userId), eq(clips.userId, userId)))
    .limit(1)
  return row ?? null
}
