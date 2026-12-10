// Pure grouping/ranking for the shared course catalog (issue 056). No DB access.

export interface CatalogRow {
  id: string
  name: string
  city: string | null
  state: string | null
  totalHoles: number
  teeCount: number
  createdBy: string
  createdAt: Date
}

export interface CatalogEntry {
  /** Course to copy from. Never the caller's own course unless they are the only holder. */
  courseId: string
  name: string
  city: string | null
  state: string | null
  totalHoles: number
  teeCount: number
  /** How many users hold this course (name + city + state). */
  holders: number
  inLibrary: boolean
}

export const norm = (s: string | null) => (s ?? '').trim().toLowerCase().replace(/\s+/g, ' ')
export const catalogKey = (r: { name: string; city: string | null; state: string | null }) =>
  `${norm(r.name)}|${norm(r.city)}|${norm(r.state)}`

/** Groups rows by course identity. Representative = another user's most complete (most tees), then newest, entry. Most-held first. */
export function groupCatalog(rows: CatalogRow[], userId: string): CatalogEntry[] {
  const groups = new Map<string, CatalogRow[]>()
  for (const r of rows) groups.set(catalogKey(r), [...(groups.get(catalogKey(r)) ?? []), r])
  const entries = [...groups.values()].map((g) => {
    const others = g.filter((r) => r.createdBy !== userId)
    const pool = others.length > 0 ? others : g
    const best = [...pool].sort((a, b) => b.teeCount - a.teeCount || b.createdAt.getTime() - a.createdAt.getTime())[0]
    return {
      courseId: best.id,
      name: best.name,
      city: best.city,
      state: best.state,
      totalHoles: best.totalHoles,
      teeCount: best.teeCount,
      holders: new Set(g.map((r) => r.createdBy)).size,
      inLibrary: g.some((r) => r.createdBy === userId),
    }
  })
  return entries.sort((a, b) => b.holders - a.holders || a.name.localeCompare(b.name))
}
