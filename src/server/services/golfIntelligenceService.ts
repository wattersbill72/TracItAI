import { and, eq, inArray } from 'drizzle-orm'
import { env } from '../../lib/env'
import { db } from '../db'
import { courses, giCourseCache } from '../db/schema'
import { recordEvent } from './telemetryService'

// ── Types ────────────────────────────────────────────────────────────────────

export interface GICourseSearchResult {
  id: string
  name: string
  city: string
  state: string
  country: string
  totalHoles: number
}

export interface GIHole {
  number: number
  par: number
  yards: number
  handicapIndex: number
}

export interface GITee {
  name: string
  color: string
  totalYards: number
  courseRating: number
  slopeRating: number
  holes: GIHole[]
}

export interface GIScorecard {
  courseId: string
  courseName: string
  city: string
  state: string
  country: string
  tees: GITee[]
}

export class GIUnavailableError extends Error {
  constructor(public readonly reason: string) {
    super('Golf Intelligence is unavailable')
  }
}

// ── Client ───────────────────────────────────────────────────────────────────

const DEV_PLACEHOLDER_KEY = 'dev-placeholder'

/** True when a real key is configured. */
export const giConfigured = (): boolean => !!env.GOLF_INTELLIGENCE_API_KEY && env.GOLF_INTELLIGENCE_API_KEY !== DEV_PLACEHOLDER_KEY
const TIMEOUT_MS = 10_000

type Json = Record<string, unknown>
const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : fallback)
const num = (v: unknown, fallback = 0): number => {
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) ? n : fallback
}
const pick = (o: Json, ...keys: string[]): unknown => keys.map((k) => o[k]).find((v) => v !== undefined && v !== null)
const list = (v: unknown): Json[] => (Array.isArray(v) ? (v as Json[]) : [])

async function giFetch(kind: 'search' | 'scorecard', path: string): Promise<Json> {
  let ok = false
  try {
    const res = await fetch(`${env.GOLF_INTELLIGENCE_BASE_URL}${path}`, {
      headers: { Authorization: `Bearer ${env.GOLF_INTELLIGENCE_API_KEY}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!res.ok) throw new GIUnavailableError(`status_${res.status}`)
    const body = (await res.json()) as Json
    ok = true
    return body
  } catch (e) {
    throw e instanceof GIUnavailableError ? e : new GIUnavailableError('network')
  } finally {
    await recordEvent({ eventType: 'course.api_lookup', properties: { kind, ok } })
  }
}

export function normalizeSearch(body: Json): GICourseSearchResult[] {
  return list(pick(body, 'courses', 'results', 'data'))
    .map((c) => ({
      id: str(pick(c, 'id', 'course_id', 'courseId')),
      name: str(pick(c, 'name', 'course_name', 'courseName')),
      city: str(c.city),
      state: str(pick(c, 'state', 'state_code', 'region')),
      country: str(c.country, 'USA'),
      totalHoles: num(pick(c, 'totalHoles', 'total_holes', 'holes'), 18),
    }))
    .filter((c) => c.id && c.name)
}

export function normalizeScorecard(body: Json, giId: string): GIScorecard {
  const root = (pick(body, 'course', 'data') as Json | undefined) ?? body
  const tees: GITee[] = list(pick(root, 'tees', 'tee_boxes', 'teeBoxes'))
    .map((t) => {
      const holes: GIHole[] = list(t.holes)
        .map((h) => ({
          number: num(pick(h, 'number', 'hole', 'hole_number', 'holeNumber')),
          par: num(h.par),
          yards: num(pick(h, 'yards', 'yardage', 'length')),
          handicapIndex: num(pick(h, 'handicapIndex', 'handicap', 'hcp', 'handicap_index')),
        }))
        .filter((h) => h.number > 0 && h.par > 0)
        .sort((a, b) => a.number - b.number)
      return {
        name: str(pick(t, 'name', 'tee_name', 'teeName')),
        color: str(pick(t, 'color', 'tee_color', 'teeColor')),
        totalYards: num(pick(t, 'totalYards', 'total_yards', 'yards')) || holes.reduce((s, h) => s + h.yards, 0),
        courseRating: num(pick(t, 'courseRating', 'course_rating', 'rating')),
        slopeRating: num(pick(t, 'slopeRating', 'slope_rating', 'slope')),
        holes,
      }
    })
    .filter((t) => t.name && t.holes.length > 0)
  if (tees.length === 0) throw new GIUnavailableError('unexpected_shape')
  return {
    courseId: str(pick(root, 'id', 'course_id', 'courseId'), giId),
    courseName: str(pick(root, 'name', 'course_name', 'courseName')),
    city: str(root.city),
    state: str(pick(root, 'state', 'state_code', 'region')),
    country: str(root.country, 'USA'),
    tees,
  }
}

/** Free endpoint. Returns [] when no real key is configured (local dev). */
export async function searchCourses(query: string, state?: string): Promise<GICourseSearchResult[]> {
  if (!giConfigured()) return []
  const params = new URLSearchParams({ name: query })
  if (state) params.set('state', state)
  return normalizeSearch(await giFetch('search', `/v1/courses?${params}`))
}

/** Costs one credit. Callers should go through getScorecardCached. */
export async function getCourseScorecard(giCourseId: string): Promise<GIScorecard> {
  if (!giConfigured()) throw new GIUnavailableError('not_configured')
  const body = await giFetch('scorecard', `/v1/courses/${encodeURIComponent(giCourseId)}/scorecard`)
  return normalizeScorecard(body, giCourseId)
}

// ── Cache ────────────────────────────────────────────────────────────────────

export async function getScorecardCached(giId: string): Promise<{ scorecard: GIScorecard; source: 'cache' | 'api' }> {
  const [hit] = await db.select().from(giCourseCache).where(eq(giCourseCache.giId, giId)).limit(1)
  if (hit) return { scorecard: hit.payload as GIScorecard, source: 'cache' }

  const scorecard = await getCourseScorecard(giId)
  await db
    .insert(giCourseCache)
    .values({
      giId,
      name: scorecard.courseName,
      city: scorecard.city,
      state: scorecard.state,
      country: scorecard.country,
      payload: scorecard,
    })
    .onConflictDoNothing()
  return { scorecard, source: 'api' }
}

/** Which of these GI ids are already local: in the shared cache or the caller's own library. */
export async function localGiIds(giIds: string[], userId: string): Promise<Set<string>> {
  if (giIds.length === 0) return new Set()
  const cached = await db.select({ id: giCourseCache.giId }).from(giCourseCache).where(inArray(giCourseCache.giId, giIds))
  const mine = await db
    .select({ id: courses.golfIntelligenceId })
    .from(courses)
    .where(and(inArray(courses.golfIntelligenceId, giIds), eq(courses.createdBy, userId)))
  return new Set([...cached.map((c) => c.id), ...mine.map((c) => c.id).filter((id): id is string => !!id)])
}
