import { ApiError } from '@/lib/api'

export type ErrorKind = 'network' | 'not_found' | 'server' | 'other'

/** A fetch that never got a response is a network problem; otherwise the HTTP status decides. */
export function classifyError(error: unknown): ErrorKind {
  if (!(error instanceof ApiError)) return 'network'
  if (error.status === 404) return 'not_found'
  if (error.status >= 500) return 'server'
  return 'other'
}
