import { createHash } from 'node:crypto'

// In-memory limiter: state lives in one function instance and is lost on cold start.
// Good enough to slow brute force in v1; replace with a shared store if abuse appears.
export const MAX_FAILURES = 5
export const WINDOW_MS = 15 * 60 * 1000

const failures = new Map<string, number[]>()

export function rateLimitKey(ip: string): string {
  return createHash('sha256').update(ip).digest('hex')
}

function recent(key: string, now: number): number[] {
  const list = (failures.get(key) ?? []).filter((t) => now - t < WINDOW_MS)
  if (list.length > 0) failures.set(key, list)
  else failures.delete(key)
  return list
}

export function isRateLimited(key: string, now = Date.now()): boolean {
  return recent(key, now).length >= MAX_FAILURES
}

export function recordFailure(key: string, now = Date.now()): void {
  const list = recent(key, now)
  list.push(now)
  failures.set(key, list)
}
