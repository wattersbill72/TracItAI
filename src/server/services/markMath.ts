import { consensus } from '../../lib/geo'

export interface OwnMark {
  holeNumber: number
  kind: 'tee' | 'green'
  teeName: string
  lat: number
  lon: number
  accuracyM: number
}

export interface PooledPoint {
  userId: string
  holeNumber: number
  kind: 'tee' | 'green'
  teeName: string
  lat: number
  lon: number
}

export interface EffectiveMark {
  hole: number
  kind: 'tee' | 'green'
  teeName: string
  lat: number
  lon: number
  /** 'own' = this user's mark (always wins); 'shared' = agreed by at least two users. */
  source: 'own' | 'shared'
  accuracyM: number | null
  users: number
}

const keyOf = (hole: number, kind: string, teeName: string) => `${hole}|${kind}|${kind === 'green' ? '' : teeName.trim().toLowerCase()}`

/** The user's own marks, plus any spot where two or more users agree and the user has no mark of their own. */
export function effectiveMarks(own: OwnMark[], pooled: PooledPoint[]): EffectiveMark[] {
  const out = new Map<string, EffectiveMark>()
  const groups = new Map<string, PooledPoint[]>()
  for (const p of pooled) {
    const k = keyOf(p.holeNumber, p.kind, p.teeName)
    groups.set(k, [...(groups.get(k) ?? []), p])
  }
  for (const [k, pts] of groups) {
    const c = consensus(pts)
    if (c) out.set(k, { hole: pts[0].holeNumber, kind: pts[0].kind, teeName: pts[0].kind === 'green' ? '' : pts[0].teeName, lat: c.lat, lon: c.lon, source: 'shared', accuracyM: null, users: c.users })
  }
  for (const m of own)
    out.set(keyOf(m.holeNumber, m.kind, m.teeName), { hole: m.holeNumber, kind: m.kind, teeName: m.kind === 'green' ? '' : m.teeName, lat: m.lat, lon: m.lon, source: 'own', accuracyM: m.accuracyM, users: 1 })
  return [...out.values()].sort((a, b) => a.hole - b.hole || a.kind.localeCompare(b.kind) || a.teeName.localeCompare(b.teeName))
}
