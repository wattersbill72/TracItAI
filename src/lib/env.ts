import { z } from 'zod'

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  BLOB_READ_WRITE_TOKEN: z.string().min(1),
  RESEND_API_KEY: z.string().min(1),
  RESEND_FROM_EMAIL: z.string().email().default('noreply@tracitai.com'),
  AWS_ACCESS_KEY_ID: z.string().min(1),
  AWS_SECRET_ACCESS_KEY: z.string().min(1),
  AWS_REGION: z.string().default('us-west-2'),
  BEDROCK_MODEL_LITE: z.string().default('amazon.nova-lite-v1:0'),
  BEDROCK_MODEL_PRO: z.string().default('amazon.nova-pro-v1:0'),
  MODAL_TOKEN_ID: z.string().min(1),
  MODAL_TOKEN_SECRET: z.string().min(1),
  MODAL_CALLBACK_SECRET: z.string().min(1),
  /** HTTPS URL of the deployed Modal `dispatch` web endpoint. Unset = CV is not configured (dispatch returns 503). */
  MODAL_DISPATCH_URL: z.string().url().optional(),
  /** Shared secret Vercel Cron sends as a bearer token. Unset = cron endpoints return 503. */
  CRON_SECRET: z.string().min(16).optional(),
  /** Feature flag for the Arccos integration. Off until Arccos grants API access and arccosService is implemented. */
  ARCCOS_ENABLED: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
  /** Optional: unset (or 'dev-placeholder') disables Golf Intelligence; the shared course catalog and manual entry still work. */
  GOLF_INTELLIGENCE_API_KEY: z.string().min(1).optional(),
  GOLF_INTELLIGENCE_BASE_URL: z.string().url().default('https://api.golfintelligence.com'),
  APP_URL: z.string().url(),
})

export type Env = z.infer<typeof envSchema>

/** Parses process.env; throws one error listing every missing or invalid variable. */
export function validateEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source)
  if (result.success) return result.data
  const problems = result.error.issues.map((i) => i.path.join('.') || '(root)')
  throw new Error(`Invalid or missing environment variables: ${[...new Set(problems)].join(', ')}`)
}

// Evaluated at import, so any handler or script that imports `env` fails fast.
export const env = validateEnv()
