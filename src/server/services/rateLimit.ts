import { createHash } from 'node:crypto'
import type { VercelRequest } from '@vercel/node'

// In-memory limiter: state lives in one function instance and is lost on cold start.
// Good enough to slow brute force in v1; replace with a shared store if abuse appears.
export const MAX_FAILURES = 5
export const WINDOW_MS = 15 * 60 * 1000

const failures = new Map<string, number[]>()

export function rateLimitKey(ip: string, bucket = 'login'): string {
  return `${bucket}:${createHash('sha256').update(ip).digest('hex')}`
}

export function clientIp(req: VercelRequest): string {
  const fwd = req.headers['x-forwarded-for']
  const first = (Array.isArray(fwd) ? fwd[0] : fwd)?.split(',')[0]?.trim()
  return first || req.socket?.remoteAddress || 'unknown'
}

interface Limit {
  max?: number
  windowMs?: number
}

function recent(key: string, now: number, windowMs = WINDOW_MS): number[] {
  const list = (failures.get(key) ?? []).filter((t) => now - t < windowMs)
  if (list.length > 0) failures.set(key, list)
  else failures.delete(key)
  return list
}

export function isRateLimited(key: string, now = Date.now(), limit: Limit = {}): boolean {
  return recent(key, now, limit.windowMs).length >= (limit.max ?? MAX_FAILURES)
}

export function recordFailure(key: string, now = Date.now(), windowMs = WINDOW_MS): void {
  const list = recent(key, now, windowMs)
  list.push(now)
  failures.set(key, list)
}
