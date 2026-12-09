export type ManualTagCategory = 'ball_flight' | 'swing_feel' | 'situation' | 'quality'

export const TAG_TAXONOMY: { category: ManualTagCategory; label: string; tags: string[] }[] = [
  { category: 'ball_flight', label: 'Ball flight & contact', tags: ['pure', 'thin', 'fat', 'toe', 'heel', 'topped', 'pull', 'push', 'draw', 'fade', 'hook', 'slice', 'high', 'low'] },
  { category: 'swing_feel', label: 'Swing feel', tags: ['over_the_top', 'early_release', 'came_off_it', 'rushed', 'hung_back', 'committed', 'decelerated', 'great_tempo', 'smooth'] },
  { category: 'situation', label: 'Situation', tags: ['into_wind', 'downwind', 'crosswind', 'uphill_lie', 'downhill_lie', 'sidehill', 'rough', 'wet', 'cold', 'pressure'] },
  { category: 'quality', label: 'Quality', tags: ['great_shot', 'good_shot', 'acceptable', 'mishit', 'unacceptable'] },
]

export const MISHIT_KEYS = ['thin', 'fat', 'toe', 'heel', 'topped', 'mishit']
/** Categories that describe a cause (what the player did or faced) versus an effect (what the ball did). */
export const CAUSE_CATEGORIES = ['swing_feel', 'situation', 'setup', 'mechanics']
export const EFFECT_CATEGORIES = ['ball_flight', 'quality']

export const tagLabel = (key: string) => key.replace(/_/g, ' ')

/** "Into the wind" -> into_wind; keeps unknown phrases as a snake_case key. */
export function normalizeTagKey(raw: string): string {
  const s = raw.trim().toLowerCase().replace(/\b(the|a)\b/g, ' ').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
  const all = TAG_TAXONOMY.flatMap((g) => g.tags)
  if (all.includes(s)) return s
  const alias: Record<string, string> = { headwind: 'into_wind', into_wind: 'into_wind', tailwind: 'downwind', down_wind: 'downwind', cross_wind: 'crosswind', wet_conditions: 'wet', uphill: 'uphill_lie', downhill: 'downhill_lie' }
  return alias[s] ?? s.slice(0, 60)
}

export function categoryOf(key: string): ManualTagCategory | null {
  return TAG_TAXONOMY.find((g) => g.tags.includes(key))?.category ?? null
}

/** Which camera an auto-detected measurement comes from (mirrors modal_app/swing_math.py). */
const DTL_KEYS = ['spine_angle_address', 'early_extension', 'early_release']
const FACE_ON_KEYS = ['shoulder_turn_top', 'hip_turn_top', 'separation_top', 'head_drift', 'lateral_sway', 'stance_width']
export function autoSource(source: string, category: string, key: string): { label: string; tone: 'teal' | 'purple' | 'blue' | 'amber' | 'gray' } {
  if (source === 'auto_nova' || source === 'auto_whisper') return { label: 'Voice', tone: 'amber' }
  if (category === 'ball_flight') return { label: 'Ball flight', tone: 'blue' }
  if (DTL_KEYS.includes(key)) return { label: 'DTL', tone: 'teal' }
  if (FACE_ON_KEYS.includes(key)) return { label: 'Face-on', tone: 'purple' }
  return { label: 'Auto', tone: 'gray' }
}

const RECENT = 'tracitai.recentTags'
export function recentTags(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT) ?? '[]')
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 30) : []
  } catch {
    return []
  }
}
export function rememberTag(key: string) {
  try {
    localStorage.setItem(RECENT, JSON.stringify([key, ...recentTags().filter((k) => k !== key)].slice(0, 30)))
  } catch {
    // recents are a convenience only
  }
}
