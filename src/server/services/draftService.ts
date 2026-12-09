import { and, asc, eq, isNull } from 'drizzle-orm'
import { db } from '../db'
import { clips, shots } from '../db/schema'
import { num } from './clipService'

export interface DraftShotDto {
  id: string
  clipId: string | null
  clipFilename: string | null
  holeNumber: number | null
  shotNumber: number | null
  club: string | null
  distanceYards: number | null
  lie: string | null
  shotResult: string | null
  conditions: string[] | null
  swingThoughts: string | null
  confidence: number | null
  voiceTranscript: string | null
}

/** Unreviewed voice extractions for a round (entry_method voice, user_confirmed null). */
export async function loadDrafts(userId: string, sessionId: string): Promise<DraftShotDto[]> {
  const rows = await db
    .select({ s: shots, filename: clips.filename })
    .from(shots)
    .leftJoin(clips, eq(clips.id, shots.clipId))
    .where(and(eq(shots.userId, userId), eq(shots.sessionId, sessionId), eq(shots.entryMethod, 'voice'), isNull(shots.userConfirmed)))
    .orderBy(asc(shots.holeNumber), asc(shots.shotNumber), asc(shots.createdAt))
  return rows.map(({ s, filename }) => ({
    id: s.id,
    clipId: s.clipId,
    clipFilename: filename,
    holeNumber: s.holeNumber,
    shotNumber: s.shotNumber,
    club: s.club,
    distanceYards: num(s.distanceYards),
    lie: s.lie,
    shotResult: s.shotResult,
    conditions: Array.isArray(s.conditions) ? (s.conditions as string[]) : null,
    swingThoughts: s.swingThoughts,
    confidence: num(s.confidence),
    voiceTranscript: s.voiceTranscript,
  }))
}
