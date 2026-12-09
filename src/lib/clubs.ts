export const CLUB_GROUPS: { label: string; clubs: string[] }[] = [
  { label: 'Woods', clubs: ['DR', '3W', '5W'] },
  { label: 'Hybrids', clubs: ['2H', '3H', '4H'] },
  { label: 'Irons', clubs: ['4i', '5i', '6i', '7i', '8i', '9i'] },
  { label: 'Wedges', clubs: ['PW', 'GW', 'SW', 'LW'] },
  { label: 'Other', clubs: ['PT', 'Unplayable'] },
]

export const CLUBS: string[] = CLUB_GROUPS.flatMap((g) => g.clubs)

const KEY = 'tracitai.recentClubs'

export function recentClubs(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(v) ? v.filter((c) => typeof c === 'string').slice(0, 5) : []
  } catch {
    return []
  }
}

export function rememberClub(club: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify([club, ...recentClubs().filter((c) => c !== club)].slice(0, 5)))
  } catch {
    // storage unavailable: recents are a convenience only
  }
}
