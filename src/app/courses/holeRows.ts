export interface HoleRow {
  number: number
  par: string
  yards: string
  hcp: string
}

export const toInt = (s: string): number | null => (s.trim() === '' ? null : Number(s))

export function blankHoles(count: number): HoleRow[] {
  return Array.from({ length: count }, (_, i) => ({ number: i + 1, par: '4', yards: '', hcp: '' }))
}
