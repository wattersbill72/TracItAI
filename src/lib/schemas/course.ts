import { z } from 'zod'

const optInt = (min: number, max: number) => z.number().int().min(min).max(max).nullish()

export const holeInputSchema = z.object({
  number: z.number().int().min(1).max(18),
  par: z.number().int().min(3).max(6),
  yards: optInt(1, 1000),
  handicapIndex: optInt(1, 18),
})

const contiguous = (h: { number: number }[]) =>
  [...h].sort((a, b) => a.number - b.number).every((x, i) => x.number === i + 1)

const holesSchema = z
  .array(holeInputSchema)
  .min(9)
  .max(18)
  .refine(contiguous, { message: 'Holes must be numbered 1..N without gaps' })

export const teeInputSchema = z.object({
  name: z.string().trim().min(1).max(50),
  color: z.string().trim().max(30).nullish(),
  totalYards: optInt(1, 12000),
  courseRating: z.number().min(50).max(90).nullish(),
  slopeRating: optInt(55, 155),
  holes: holesSchema,
})

const uniqueTeeNames = (tees: { name: string }[]) =>
  new Set(tees.map((t) => t.name.toLowerCase())).size === tees.length

export const manualCourseSchema = z.object({
  name: z.string().trim().min(1).max(120),
  city: z.string().trim().min(1).max(80),
  state: z.string().trim().min(1).max(40),
  country: z.string().trim().max(60).optional(),
  tees: z.array(teeInputSchema).min(1).max(8).refine(uniqueTeeNames, { message: 'Tee names must be unique' }),
  allowDuplicate: z.boolean().optional(),
})

export const holeEditSchema = z.object({
  par: z.number().int().min(3).max(6).optional(),
  yards: z.number().int().min(1).max(1000).nullable().optional(),
  handicapIndex: z.number().int().min(1).max(18).nullable().optional(),
})

export const createFromGISchema = z.object({
  giId: z.string().min(1).max(100),
  selectedTees: z.array(z.string().max(50)).max(8).optional(),
  allowDuplicate: z.boolean().optional(),
  edits: z
    .object({
      name: z.string().trim().min(1).max(120).optional(),
      city: z.string().trim().max(80).optional(),
      state: z.string().trim().max(40).optional(),
      holes: z
        .array(holeEditSchema.extend({ tee: z.string().max(50), number: z.number().int().min(1).max(18) }))
        .max(8 * 18)
        .optional(),
    })
    .optional(),
})

export const courseUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    city: z.string().trim().min(1).max(80).optional(),
    state: z.string().trim().min(1).max(40).optional(),
    sharedToCatalog: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0)

export const teeUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(50).optional(),
    color: z.string().trim().max(30).nullable().optional(),
    courseRating: z.number().min(50).max(90).nullable().optional(),
    slopeRating: z.number().int().min(55).max(155).nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0)

export const holeOverrideSchema = z.object({
  overrides: z
    .array(
      z.object({
        holeNumber: z.number().int().min(1).max(18),
        type: z.enum(['tee_under_repair', 'temporary_green', 'pin_not_in_normal_position', 'hole_closed', 'custom_note']),
        note: z.string().trim().max(200).optional(),
      }),
    )
    .max(18)
    .refine((o) => new Set(o.map((x) => x.holeNumber)).size === o.length, { message: 'One override per hole' })
    .refine((o) => o.every((x) => x.type !== 'custom_note' || !!x.note), { message: 'Custom note needs text' }),
})

export type HoleInput = z.infer<typeof holeInputSchema>
export type TeeInput = z.infer<typeof teeInputSchema>
export type ManualCourseInput = z.infer<typeof manualCourseSchema>
export type HoleOverrideType = z.infer<typeof holeOverrideSchema>['overrides'][number]['type']

export const createRoundSchema = z.object({
  type: z.literal('round'),
  courseId: z.string().uuid(),
  teeId: z.string().uuid(),
  sessionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  weatherConditions: z.string().trim().max(40).optional(),
  temperatureF: z.number().int().min(-20).max(130).optional(),
  windDescription: z.string().trim().max(100).optional(),
  camerasConfigured: z.boolean().optional(),
  holeOverrides: holeOverrideSchema.shape.overrides.optional(),
})

export const updateRoundSchema = z.object({
  sessionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  weatherConditions: z.string().trim().max(40).nullish(),
  temperatureF: z.number().int().min(-20).max(130).nullish(),
  windDescription: z.string().trim().max(100).nullish(),
})
