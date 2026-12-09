import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime'
import { z } from 'zod'
import { CLUBS } from '../../lib/clubs'
import { LIES, SHOT_RESULTS } from '../../lib/schemas/shot'
import { env } from '../../lib/env'

export interface RoundContext {
  courseName: string
  sessionDate: string
  teeName: string
  teeYards: number | null
  holes: { hole: number; par: number; yards: number | null }[]
  /** Set for range and short-game sessions: there are no holes. */
  practice?: boolean
}

export interface ExtractedShot {
  hole: number | null
  shotNumber: number | null
  club: string | null
  distanceYards: number | null
  lie: (typeof LIES)[number] | null
  shotResult: (typeof SHOT_RESULTS)[number] | null
  conditions: string[] | null
  swingThoughts: string | null
  confidence: number
}

/** The extraction prompt from Issue 025, verbatim apart from the template fields. */
export function buildPrompt(ctx: RoundContext, transcript: string): string {
  return `You are extracting golf shot data from a spoken transcript recorded during a golf round.

Session context:
- Course: ${ctx.courseName}
- Date: ${ctx.sessionDate}
- Tees: ${ctx.teeName} (${ctx.teeYards ?? 'unknown'} yards)
- Hole data: ${JSON.stringify(ctx.holes)}
${ctx.practice ? '- This is a practice session with no holes: return "hole" as null and number the shots in the order spoken.\n' : ''}
Transcript: "${transcript.replace(/"/g, "'")}"

Extract ALL golf shots mentioned. For each shot return:
{
  "hole": number | null,
  "shot_number": number | null,
  "club": string | null,
  "distance_yards": number | null,
  "lie": string | null,
  "shot_result": string | null,
  "conditions": string[] | null,
  "swing_thoughts": string | null,
  "confidence": number
}

Return ONLY a JSON array. No preamble, no explanation.
Null any field you cannot extract with reasonable confidence.`
}

const CLUB_WORDS: [RegExp, string][] = [
  [/^(driver|dr|1 ?w|one wood)$/, 'DR'],
  [/^(3 ?w|three wood)$/, '3W'],
  [/^(5 ?w|five wood)$/, '5W'],
  [/^(2 ?h|two hybrid)$/, '2H'],
  [/^(3 ?h|three hybrid)$/, '3H'],
  [/^(4 ?h|four hybrid)$/, '4H'],
  [/^(pitching wedge|pw)$/, 'PW'],
  [/^(gap wedge|approach wedge|gw|aw)$/, 'GW'],
  [/^(sand wedge|sw)$/, 'SW'],
  [/^(lob wedge|lw)$/, 'LW'],
  [/^(putter|putt|pt)$/, 'PT'],
]
const NUM_WORDS: Record<string, string> = { two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9' }

export function normalizeClub(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const s = raw.trim().toLowerCase().replace(/[-.]/g, ' ').replace(/\s+/g, ' ')
  if (!s) return null
  const exact = CLUBS.find((c) => c.toLowerCase() === s)
  if (exact) return exact
  for (const [re, club] of CLUB_WORDS) if (re.test(s)) return club
  const iron = /^(?:(\d)|(two|three|four|five|six|seven|eight|nine)) ?(?:iron|i)$/.exec(s)
  if (iron) {
    const n = iron[1] ?? NUM_WORDS[iron[2]]
    return CLUBS.includes(`${n}i`) ? `${n}i` : null
  }
  return null
}

const norm = (v: unknown) => (typeof v === 'string' ? v.trim().toLowerCase().replace(/[\s-]+/g, '_') : null)
const pick = <T extends readonly string[]>(list: T, v: unknown, aliases: Record<string, T[number]> = {}): T[number] | null => {
  const s = norm(v)
  if (!s) return null
  return (list as readonly string[]).includes(s) ? (s as T[number]) : (aliases[s] ?? null)
}

const posInt = (max: number) => z.preprocess((v) => (typeof v === 'string' && v.trim() !== '' ? Number(v) : v), z.number().int().min(1).max(max)).nullish().catch(null)

const rawShot = z.object({
  hole: posInt(18),
  shot_number: posInt(20),
  club: z.unknown().optional(),
  distance_yards: z.preprocess((v) => (typeof v === 'string' ? Number(v) : v), z.number().min(0).max(700)).nullish().catch(null),
  lie: z.unknown().optional(),
  shot_result: z.unknown().optional(),
  conditions: z.array(z.string().trim().min(1).max(40)).max(6).nullish().catch(null),
  swing_thoughts: z.string().trim().max(300).nullish().catch(null),
  confidence: z.preprocess((v) => (typeof v === 'string' ? Number(v) : v), z.number()).catch(0),
})

/** Parses Nova's reply into validated shots; anything unusable becomes null rather than a guess. */
export function parseNovaOutput(text: string): ExtractedShot[] {
  const start = text.indexOf('[')
  const end = text.lastIndexOf(']')
  if (start < 0 || end <= start) return []
  let arr: unknown
  try {
    arr = JSON.parse(text.slice(start, end + 1))
  } catch {
    return []
  }
  if (!Array.isArray(arr)) return []
  return arr.slice(0, 40).flatMap((item): ExtractedShot[] => {
    const p = rawShot.safeParse(item)
    if (!p.success) return []
    const d = p.data
    const shot: ExtractedShot = {
      hole: d.hole ?? null,
      shotNumber: d.shot_number ?? null,
      club: normalizeClub(d.club),
      distanceYards: d.distance_yards ?? null,
      lie: pick(LIES, d.lie, { light_rough: 'rough', first_cut: 'rough', heavy_rough: 'deep_rough', bunker: 'sand', trap: 'sand', greenside: 'fringe', putting_green: 'green' }),
      shotResult: pick(SHOT_RESULTS, d.shot_result, { left: 'left_rough', right: 'right_rough', rough: 'left_rough', bunker: 'sand', out_of_bounds: 'ob', in_the_hole: 'holed', hole_out: 'holed', on_the_green: 'green' }),
      conditions: d.conditions && d.conditions.length ? d.conditions : null,
      swingThoughts: d.swing_thoughts || null,
      confidence: Math.round(Math.min(1, Math.max(0, d.confidence)) * 1000) / 1000,
    }
    const hasContent = shot.club || shot.distanceYards !== null || shot.lie || shot.shotResult || shot.swingThoughts || shot.hole
    return hasContent ? [shot] : []
  })
}

let client: BedrockRuntimeClient | null = null

export async function extractShots(ctx: RoundContext, transcript: string): Promise<ExtractedShot[]> {
  if (!transcript.trim()) return []
  client ??= new BedrockRuntimeClient({
    region: env.AWS_REGION,
    credentials: { accessKeyId: env.AWS_ACCESS_KEY_ID, secretAccessKey: env.AWS_SECRET_ACCESS_KEY },
  })
  const out = await client.send(
    new ConverseCommand({
      modelId: env.BEDROCK_MODEL_LITE,
      messages: [{ role: 'user', content: [{ text: buildPrompt(ctx, transcript) }] }],
      inferenceConfig: { maxTokens: 2000, temperature: 0 },
    }),
  )
  const text = out.output?.message?.content?.map((c) => c.text ?? '').join('') ?? ''
  return parseNovaOutput(text)
}
