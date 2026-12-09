import { z } from 'zod'

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
})

export const passwordSchema = z
  .string()
  .min(8, 'At least 8 characters')
  .regex(/[A-Z]/, 'At least 1 uppercase letter')
  .regex(/[0-9]/, 'At least 1 number')

export const registerSchema = z.object({
  token: z.string().min(1),
  name: z.string().trim().min(1).max(100),
  password: passwordSchema,
})

export const inviteCreateSchema = z.object({
  email: z.string().trim().email(),
  name: z.string().trim().min(1).max(100).optional(),
})

export const waitlistSchema = z.object({
  email: z.string().trim().email(),
  name: z.string().trim().min(1).max(100),
  message: z.string().trim().max(280).optional(),
})

export const forgotPasswordSchema = z.object({
  email: z.string().email(),
})

export const resetPasswordSchema = z.object({
  token: z.string().min(1),
  password: passwordSchema,
})

export type LoginInput = z.infer<typeof loginSchema>
export type RegisterInput = z.infer<typeof registerSchema>
export type WaitlistInput = z.infer<typeof waitlistSchema>
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>
