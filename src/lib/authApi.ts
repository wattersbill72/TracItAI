import type { AuthUser } from '@/stores/authStore'
import { ApiError, rawRequest } from '@/lib/api'

export { ApiError }

// Unauthenticated auth endpoints. Authenticated calls go through `api` in api.ts.
const post = <T>(path: string, body?: unknown) => rawRequest<T>('POST', path, body)

export const login = (email: string, password: string) =>
  post<{ accessToken: string; user: AuthUser }>('/api/auth/login', { email, password })

export const logout = () => post<{ success: true }>('/api/auth/logout')

export const joinWaitlist = (v: { email: string; name: string; message?: string }) =>
  post<{ success: true; message: string }>('/api/auth/waitlist', v)

export const validateInvite = (token: string) =>
  rawRequest<{ valid: true; email: string; name?: string }>(
    'GET',
    `/api/auth/invite/validate/${encodeURIComponent(token)}`,
  )

export const registerAccount = (v: { token: string; name: string; password: string }) =>
  post<{ accessToken: string; user: AuthUser }>('/api/auth/register', v)

export const forgotPassword = (email: string) =>
  post<{ success: true; message: string }>('/api/auth/forgot-password', { email })

export const resetPassword = (token: string, password: string) =>
  post<{ success: true }>('/api/auth/reset-password', { token, password })
