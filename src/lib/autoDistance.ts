// Start distance to the green from a clip's GPS point (issue 059). Pure.
import { distanceYards, type LatLon } from './geo'

/** Worst GPS dilution of precision we trust for yardage (about 5-10 m of error at or below this). */
export const MAX_DOP = 4
const MIN_YARDS = 30 // inside this the shot is short game; entered distances (and feet) are better than GPS
const MAX_YARDS = 650

export interface ClipGps extends LatLon {
  dop: number | null
  fix: number | null
}

export interface ShotForGps {
  lie: string | null
  distanceYards: number | null
  distanceSource: string | null
}

/**
 * Yards from the clip position to the green mark, or null when the shot is not eligible or the data is not trustworthy.
 * Never replaces a distance the user entered: only an empty distance, or one this function produced earlier, is filled.
 */
export function gpsStartDistance(clip: ClipGps | null, green: LatLon | null, shot: ShotForGps): number | null {
  if (!clip || !green) return null
  if (shot.distanceYards !== null && shot.distanceSource !== 'gps') return null
  if (!shot.lie || shot.lie === 'tee' || shot.lie === 'green' || shot.lie === 'fringe') return null
  if (clip.fix === null || clip.fix < 2 || clip.dop === null || clip.dop > MAX_DOP) return null
  const yards = Math.round(distanceYards(clip, green))
  return yards > MIN_YARDS && yards <= MAX_YARDS ? yards : null
}
