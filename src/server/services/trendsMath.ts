/** Pure aggregation helpers for the trends endpoints. */

export const MIN_CORRELATION_SAMPLE = 20
export const MIN_CORRELATION = 0.4

export interface TaggedShot {
  id: string
  /** Confirmed tag keys on the shot, with their category. */
  tags: { key: string; category: string }[]
}

/** Phi coefficient for two binary variables from their 2x2 counts. Returns 0 when a margin is empty. */
export function phi(both: number, onlyA: number, onlyB: number, neither: number): number {
  const d = Math.sqrt((both + onlyA) * (onlyB + neither) * (both + onlyB) * (onlyA + neither))
  return d === 0 ? 0 : (both * neither - onlyA * onlyB) / d
}

export interface Correlation {
  cause: string
  effect: string
  correlation: number
  sampleSize: number
}

/**
 * For every (cause tag, effect tag) pair on shots that carry at least one confirmed tag, the phi correlation.
 * Needs at least `minSample` such shots overall and at least 3 co-occurrences per pair; only positive correlations
 * of at least `minCorr` are returned, strongest first.
 */
export function correlations(shots: TaggedShot[], causeCats: string[], effectCats: string[], minSample = MIN_CORRELATION_SAMPLE, minCorr = MIN_CORRELATION): Correlation[] {
  const pop = shots.filter((s) => s.tags.length > 0)
  if (pop.length < minSample) return []
  const keysOf = (cats: string[]) => [...new Set(pop.flatMap((s) => s.tags.filter((t) => cats.includes(t.category)).map((t) => t.key)))]
  const causes = keysOf(causeCats)
  const effects = keysOf(effectCats).filter((e) => !causes.includes(e))
  const sets = pop.map((s) => new Set(s.tags.map((t) => t.key)))
  const out: Correlation[] = []
  for (const c of causes) {
    for (const e of effects) {
      let both = 0, onlyA = 0, onlyB = 0, neither = 0
      for (const set of sets) {
        const a = set.has(c), b = set.has(e)
        if (a && b) both++
        else if (a) onlyA++
        else if (b) onlyB++
        else neither++
      }
      if (both < 3) continue
      const r = phi(both, onlyA, onlyB, neither)
      if (r >= minCorr) out.push({ cause: c, effect: e, correlation: Math.round(r * 1000) / 1000, sampleSize: both + onlyA + onlyB + neither })
    }
  }
  return out.sort((a, b) => b.correlation - a.correlation || b.sampleSize - a.sampleSize)
}

export type Range = '7' | '30' | '90' | 'season'

/** First date (YYYY-MM-DD, UTC) included in the range. */
export function rangeStart(range: Range, now = new Date()): string {
  if (range === 'season') return `${now.getUTCFullYear()}-01-01`
  const d = new Date(now.getTime() - Number(range) * 86_400_000)
  return d.toISOString().slice(0, 10)
}

/** The window of equal length immediately before the range, for trend arrows. 'season' has no comparable window. */
export function previousWindow(range: Range, now = new Date()): { from: string; to: string } | null {
  if (range === 'season') return null
  const days = Number(range)
  const to = rangeStart(range, now)
  const from = new Date(new Date(`${to}T00:00:00Z`).getTime() - days * 86_400_000).toISOString().slice(0, 10)
  return { from, to }
}

export interface TrendFilter {
  club?: string
  tag?: string
}

const first = (v: unknown) => (Array.isArray(v) ? v[0] : v)

/** Optional `club` and `tag` query params; malformed values are ignored rather than rejected. */
export function parseFilter(query: Record<string, unknown>): TrendFilter {
  const club = first(query.club)
  const tag = first(query.tag)
  return {
    club: typeof club === 'string' && club.length > 0 && club.length <= 30 ? club : undefined,
    tag: typeof tag === 'string' && /^[a-z0-9_]{1,60}$/.test(tag) ? tag : undefined,
  }
}

export const parseRange = (v: unknown, fallback: Range = '30'): Range => (v === '7' || v === '30' || v === '90' || v === 'season' ? v : fallback)

export const round1 = (n: number) => Math.round(n * 10) / 10
export const round3 = (n: number) => Math.round(n * 1000) / 1000
