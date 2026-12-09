import { useAuthStore, type AuthUser } from '@/stores/authStore'

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
    public readonly details: Record<string, unknown> = {},
  ) {
    super(message)
  }
}

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE'

/** Unauthenticated-capable fetch core; throws ApiError on non-2xx. */
export async function rawRequest<T>(method: Method, path: string, body?: unknown, token?: string | null): Promise<T> {
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(path, {
    method,
    headers,
    credentials: 'same-origin',
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(data.error ?? 'Request failed', res.status, data.code ?? 'UNKNOWN', data)
  return data as T
}

// One refresh at a time: concurrent calls would present the same (rotating) cookie twice.
let inflight: Promise<string> | null = null

/** Rotates the session via the refresh cookie. On failure clears auth state and rethrows. */
export function refreshSession(): Promise<string> {
  inflight ??= rawRequest<{ accessToken: string; user: AuthUser }>('POST', '/api/auth/refresh')
    .then((r) => {
      useAuthStore.getState().setSession(r.accessToken, r.user)
      return r.accessToken
    })
    .catch((e) => {
      useAuthStore.getState().clear()
      throw e
    })
    .finally(() => {
      inflight = null
    })
  return inflight
}

async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  try {
    return await rawRequest<T>(method, path, body, useAuthStore.getState().accessToken)
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 401) throw e
    const token = await refreshSession() // failure clears state; guards redirect to /login
    return rawRequest<T>(method, path, body, token)
  }
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body),
  delete: <T>(path: string) => request<T>('DELETE', path),
}
