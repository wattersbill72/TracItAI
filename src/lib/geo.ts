// Pure geometry for hole marks (issue 058). No DB, no browser APIs.

export interface LatLon {
  lat: number
  lon: number
}

const EARTH_M = 6_371_000
const M_PER_YARD = 0.9144
const rad = (d: number) => (d * Math.PI) / 180

/** Great-circle distance in metres. */
export function distanceMeters(a: LatLon, b: LatLon): number {
  const dLat = rad(b.lat - a.lat)
  const dLon = rad(b.lon - a.lon)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2
  return 2 * EARTH_M * Math.asin(Math.min(1, Math.sqrt(h)))
}

export const distanceYards = (a: LatLon, b: LatLon): number => distanceMeters(a, b) / M_PER_YARD

const median = (v: number[]) => {
  const s = [...v].sort((x, y) => x - y)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

export interface UserPoint extends LatLon {
  userId: string
}

export interface Consensus extends LatLon {
  /** Distinct users whose marks fall within the radius of the chosen cluster. */
  users: number
}

/**
 * Position at least `minUsers` different users agree on (within `radiusM` of a common point). Picks the point with
 * the most distinct supporters, returns the median of that cluster, or null when no two users agree.
 */
export function consensus(points: UserPoint[], radiusM = 25, minUsers = 2): Consensus | null {
  let best: UserPoint[] | null = null
  let bestUsers = 0
  for (const p of points) {
    const cluster = points.filter((q) => distanceMeters(p, q) <= radiusM)
    const users = new Set(cluster.map((q) => q.userId)).size
    if (users > bestUsers || (users === bestUsers && best && cluster.length > best.length)) {
      best = cluster
      bestUsers = users
    }
  }
  if (!best || bestUsers < minUsers) return null
  return { lat: median(best.map((p) => p.lat)), lon: median(best.map((p) => p.lon)), users: bestUsers }
}

/** Largest GPS error (metres) we accept for a mark. Worse fixes are rejected so the user can retry in the open. */
export const MAX_MARK_ACCURACY_M = 20
