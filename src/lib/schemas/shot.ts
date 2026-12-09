import { z } from 'zod'
import { CLUBS } from '../clubs'

export const LIES = ['tee', 'fairway', 'rough', 'deep_rough', 'sand', 'recovery', 'fringe', 'green'] as const
export const SHOT_RESULTS = ['fairway', 'left_rough', 'right_rough', 'sand', 'ob', 'water', 'green', 'holed'] as const

export const shotInputSchema = z.object({
  holeNumber: z.number().int().min(1).max(18),
  shotNumber: z.number().int().min(1).max(20),
  club: z.enum(CLUBS as [string, ...string[]]).nullish(),
  distanceYards: z.number().min(0).max(700).nullish(),
  lie: z.enum(LIES),
  shotResult: z.enum(SHOT_RESULTS).nullish(),
  pinDistanceFeet: z.number().min(0).max(300).nullish(),
  entryMethod: z.enum(['form', 'voice']).default('form'),
})
export type ShotInputBody = z.infer<typeof shotInputSchema>

export const holeShotsSchema = z.object({
  shots: z
    .array(shotInputSchema.omit({ holeNumber: true }))
    .max(20)
    .refine((s) => new Set(s.map((x) => x.shotNumber)).size === s.length, { message: 'Duplicate shot numbers' }),
})

export const holeSummarySchema = z.object({
  score: z.number().int().min(1).max(20),
  fairwayHit: z.boolean().nullish(),
  fairwayMissDirection: z.enum(['left', 'right']).nullish(),
  gir: z.boolean().nullish(),
  putts: z.number().int().min(0).max(10).nullish(),
  penaltyStrokes: z.number().int().min(0).max(10).default(0),
  notes: z.string().trim().max(500).nullish(),
})
export type HoleSummaryBody = z.infer<typeof holeSummarySchema>
