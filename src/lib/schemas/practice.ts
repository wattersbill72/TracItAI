import { z } from 'zod'
import { CLUBS } from '../clubs'

export const SHORT_GAME_TYPES = ['chip', 'pitch', 'flop', 'bunker', 'putt'] as const
export type ShortGameType = (typeof SHORT_GAME_TYPES)[number]

const WEDGES = ['PW', 'GW', 'SW', 'LW']
/** Clubs allowed per short-game shot type: wedges for everything around the green, the putter for putts. */
export const CLUBS_FOR_TYPE: Record<ShortGameType, string[]> = {
  chip: WEDGES,
  pitch: WEDGES,
  flop: WEDGES,
  bunker: WEDGES,
  putt: ['PT'],
}
export const MAX_CHIP_YARDS = 50
export const MAX_PUTT_FEET = 60

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const club = z.enum(CLUBS as [string, ...string[]])

export const createPracticeSchema = z.object({
  type: z.enum(['range', 'short_game']),
  sessionDate: date,
  intention: z.string().trim().max(200).nullish(),
  camerasConfigured: z.boolean().optional(),
})

export const rangeShotSchema = z.object({
  club,
  distanceYards: z.number().min(0).max(400).nullish(),
  drill: z.string().trim().max(120).nullish(),
  swingThoughts: z.string().trim().max(300).nullish(),
})

export const shortGameShotSchema = z
  .object({
    shotType: z.enum(SHORT_GAME_TYPES),
    club,
    /** Yards for chip, pitch, flop and bunker; feet for putts. */
    distance: z.number().min(0).max(MAX_PUTT_FEET),
    made: z.boolean().default(false),
    swingThoughts: z.string().trim().max(300).nullish(),
  })
  .superRefine((s, ctx) => {
    if (!CLUBS_FOR_TYPE[s.shotType].includes(s.club)) ctx.addIssue({ code: 'custom', path: ['club'], message: 'Club does not fit this shot type' })
    if (s.shotType !== 'putt' && s.distance > MAX_CHIP_YARDS) ctx.addIssue({ code: 'custom', path: ['distance'], message: `Over ${MAX_CHIP_YARDS} yards` })
  })

export type RangeShotBody = z.infer<typeof rangeShotSchema>
export type ShortGameShotBody = z.infer<typeof shortGameShotSchema>
