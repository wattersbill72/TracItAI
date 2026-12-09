export interface ArcPoint {
  x: number
  y: number
  confidence: number
  is_apex?: boolean
  is_landing?: boolean
}

/** Points worth drawing: low-confidence detections are skipped. */
export const usableArc = (pts: ArcPoint[] | null | undefined) => (pts ?? []).filter((p) => p.confidence >= 0.3)

/** Smooth path through the points as chained cubic beziers (Catmull-Rom converted), in the same 0..1 space. */
export function arcPath(pts: ArcPoint[]): string {
  if (pts.length < 2) return ''
  const f = (n: number) => Math.round(n * 10000) / 10000
  let d = `M ${f(pts[0].x)} ${f(pts[0].y)}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(i + 2, pts.length - 1)]
    d += ` C ${f(p1.x + (p2.x - p0.x) / 6)} ${f(p1.y + (p2.y - p0.y) / 6)}, ${f(p2.x - (p3.x - p1.x) / 6)} ${f(p2.y - (p3.y - p1.y) / 6)}, ${f(p2.x)} ${f(p2.y)}`
  }
  return d
}

export const arcColor = (pts: ArcPoint[]) => (pts.reduce((a, p) => a + p.confidence, 0) / Math.max(1, pts.length) >= 0.5 ? '#22c55e' : '#f59e0b')
