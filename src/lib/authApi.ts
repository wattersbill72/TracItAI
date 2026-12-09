import type { AuthUser } from '@/stores/authStore'

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
  ) {
    super(message)
  }
}

async function post<T>(url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(data.error ?? 'Request failed', res.status, data.code ?? 'UNKNOWN')
  return data as T
}

export const login = (email: string, password: string) =>
  post<{ accessToken: string; user: AuthUser }>('/api/auth/login', { email, password })

export const logout = () => post<{ success: true }>('/api/auth/logout')

// One refresh at a time: concurrent calls would present the same (rotating) cookie twice.
let inflight: Promise<{ accessToken: string }> | null = null
export function refresh() {
  inflight ??= post<{ accessToken: string }>('/api/auth/refresh').finally(() => {
    inflight = null
  })
  return inflight
}

export const joinWaitlist = (v: { email: string; name: string; message?: string }) =>
  post<{ success: true; message: string }>('/api/auth/waitlist', v)

async function get<T>(url: string): Promise<T> {
  const res = await fetch(url, { credentials: 'same-origin' })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(data.error ?? 'Request failed', res.status, data.code ?? 'UNKNOWN')
  return data as T
}

export const validateInvite = (token: string) =>
  get<{ valid: true; email: string; name?: string }>(`/api/auth/invite/validate/${encodeURIComponent(token)}`)

export const registerAccount = (v: { token: string; name: string; password: string }) =>
  post<{ accessToken: string; user: AuthUser }>('/api/auth/register', v)

export const forgotPassword = (email: string) =>
  post<{ success: true; message: string }>('/api/auth/forgot-password', { email })

export const resetPassword = (token: string, password: string) =>
  post<{ success: true }>('/api/auth/reset-password', { token, password })
