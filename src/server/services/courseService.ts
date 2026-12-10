import { randomUUID } from 'node:crypto'
import { and, asc, eq, ilike, or, sql, type AnyColumn, type SQL } from 'drizzle-orm'
import type { TeeInput } from '../../lib/schemas/course'
import { db } from '../db'
import { courseHoles, courses, courseTees, holeMarks } from '../db/schema'
import { groupCatalog, norm, type CatalogEntry } from './catalogMath'
import { effectiveMarks, type EffectiveMark } from './markMath'

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export interface CourseDetail {
  id: string
  giId: string | null
  name: string
  city: string | null
  state: string | null
  country: string
  isManuallyEntered: boolean
  sharedToCatalog: boolean
  createdAt: Date
  tees: {
    id: string
    name: string
    color: string | null
    totalYards: number | null
    rating: number | null
    slope: number | null
    holes: { id: string; number: number; par: number; yards: number | null; handicapIndex: number | null; isModified: boolean }[]
  }[]
}

/** Course owned by `userId`, or null. Every course read goes through here or filters by createdBy. */
export async function loadCourse(userId: string, courseId: string): Promise<CourseDetail | null> {
  if (!UUID_RE.test(courseId)) return null
  return loadCourseWhere(courseId, and(eq(courses.id, courseId), eq(courses.createdBy, userId)))
}

/** A course another user has shared to the catalog (public reference data: course, tee and hole fields only). */
export async function loadCatalogCourse(courseId: string): Promise<CourseDetail | null> {
  if (!UUID_RE.test(courseId)) return null
  return loadCourseWhere(courseId, and(eq(courses.id, courseId), eq(courses.sharedToCatalog, true)))
}

async function loadCourseWhere(courseId: string, where: SQL | undefined): Promise<CourseDetail | null> {
  const [course] = await db.select().from(courses).where(where).limit(1)
  if (!course) return null
  const tees = await db.select().from(courseTees).where(eq(courseTees.courseId, courseId)).orderBy(asc(courseTees.createdAt))
  const holes = await db.select().from(courseHoles).where(eq(courseHoles.courseId, courseId)).orderBy(asc(courseHoles.holeNumber))
  return {
    id: course.id,
    giId: course.golfIntelligenceId,
    name: course.name,
    city: course.city,
    state: course.state,
    country: course.country,
    isManuallyEntered: course.isManuallyEntered,
    sharedToCatalog: course.sharedToCatalog,
    createdAt: course.createdAt,
    tees: tees.map((t) => ({
      id: t.id,
      name: t.teeName,
      color: t.teeColor,
      totalYards: t.totalYards,
      rating: t.courseRating === null ? null : Number(t.courseRating),
      slope: t.slopeRating,
      holes: holes
        .filter((h) => h.teeId === t.id)
        .map((h) => ({
          id: h.id,
          number: h.holeNumber,
          par: h.par,
          yards: h.yards,
          handicapIndex: h.handicapIndex,
          isModified: h.isModified,
        })),
    })),
  }
}

/** An existing course in the caller's library with the same name + city (or same GI id). */
export async function findDuplicate(userId: string, name: string, city: string, giId?: string | null) {
  const [byName] = await db
    .select({ id: courses.id, name: courses.name })
    .from(courses)
    .where(and(eq(courses.createdBy, userId), ilike(courses.name, name.replace(/[%_\\]/g, '\\$&')), ilike(courses.city, city.replace(/[%_\\]/g, '\\$&'))))
    .limit(1)
  if (byName) return byName
  if (!giId) return null
  const [byGi] = await db
    .select({ id: courses.id, name: courses.name })
    .from(courses)
    .where(and(eq(courses.createdBy, userId), eq(courses.golfIntelligenceId, giId)))
    .limit(1)
  return byGi ?? null
}

export interface NewCourse {
  name: string
  city: string
  state: string
  country: string
  giId: string | null
  manual: boolean
  tees: (TeeInput & { modifiedHoles?: Set<number> })[]
}

const totalOf = (t: TeeInput) => t.totalYards ?? (t.holes.every((h) => h.yards) ? t.holes.reduce((s, h) => s + (h.yards ?? 0), 0) : null)

/** Inserts course + tees + holes in one atomic batch. */
export async function insertCourse(userId: string, input: NewCourse): Promise<string> {
  const courseId = randomUUID()
  const teeRows = input.tees.map((t) => ({
    id: randomUUID(),
    courseId,
    teeName: t.name,
    teeColor: t.color ?? null,
    totalYards: totalOf(t),
    courseRating: t.courseRating == null ? null : t.courseRating.toFixed(1),
    slopeRating: t.slopeRating ?? null,
  }))
  const holeRows = input.tees.flatMap((t, i) =>
    t.holes.map((h) => ({
      courseId,
      teeId: teeRows[i].id,
      holeNumber: h.number,
      par: h.par,
      yards: h.yards ?? null,
      handicapIndex: h.handicapIndex ?? null,
      isModified: t.modifiedHoles?.has(h.number) ?? false,
    })),
  )
  await db.batch([
    db.insert(courses).values({
      id: courseId,
      golfIntelligenceId: input.giId,
      name: input.name,
      city: input.city,
      state: input.state,
      country: input.country,
      totalHoles: Math.max(...input.tees.map((t) => t.holes.length)),
      isManuallyEntered: input.manual,
      createdBy: userId,
    }),
    db.insert(courseTees).values(teeRows),
    db.insert(courseHoles).values(holeRows),
  ])
  return courseId
}

/** Re-sums a tee's total yards from its holes (null if any hole has no yardage). */
export async function recomputeTeeTotal(teeId: string): Promise<void> {
  await db.execute(sql`
    update course_tees set total_yards = (
      select case when count(*) = count(yards) then sum(yards)::int else null end
      from course_holes where tee_id = ${teeId}
    ) where id = ${teeId}`)
}

/** Catalog search across users: shared courses plus the caller's own, matching name (and state). Capped at 200 rows. */
export async function searchCatalog(userId: string, q: string, state?: string): Promise<CatalogEntry[]> {
  const esc = (v: string) => v.replace(/[%_\\]/g, '\\$&')
  const rows = await db
    .select({
      id: courses.id,
      name: courses.name,
      city: courses.city,
      state: courses.state,
      totalHoles: courses.totalHoles,
      createdBy: courses.createdBy,
      createdAt: courses.createdAt,
      teeCount: sql<number>`(select count(*)::int from course_tees t where t.course_id = ${courses.id})`,
    })
    .from(courses)
    .where(
      and(
        ilike(courses.name, `%${esc(q)}%`),
        state ? ilike(courses.state, esc(state)) : undefined,
        or(eq(courses.sharedToCatalog, true), eq(courses.createdBy, userId)),
      ),
    )
    .limit(200)
  return groupCatalog(rows.filter((r) => r.teeCount > 0), userId)
}

/** Copies a shared course into the caller's library. Hole modification flags are not carried over. */
export async function copyFromCatalog(userId: string, sourceId: string): Promise<string | null> {
  const src = await loadCatalogCourse(sourceId)
  if (!src || src.tees.length === 0) return null
  return insertCourse(userId, {
    name: src.name,
    city: src.city ?? '',
    state: src.state ?? '',
    country: src.country,
    giId: null,
    manual: true,
    tees: src.tees.map((t) => ({
      name: t.name,
      color: t.color,
      totalYards: t.totalYards,
      courseRating: t.rating,
      slopeRating: t.slope,
      holes: t.holes.map((h) => ({ number: h.number, par: h.par, yards: h.yards, handicapIndex: h.handicapIndex })),
    })),
  })
}

// ── Hole marks (issue 058) ───────────────────────────────────────────────────

const normSql = (col: AnyColumn) => sql`lower(regexp_replace(btrim(coalesce(${col}, '')), '\\s+', ' ', 'g'))`

/** Marks that apply to this user's course: their own, plus positions two or more golfers agree on. */
export async function listMarks(userId: string, course: CourseDetail): Promise<EffectiveMark[]> {
  const own = await db.select().from(holeMarks).where(and(eq(holeMarks.userId, userId), eq(holeMarks.courseId, course.id)))
  const pooled = await db
    .select({ userId: holeMarks.userId, holeNumber: holeMarks.holeNumber, kind: holeMarks.kind, teeName: holeMarks.teeName, lat: holeMarks.lat, lon: holeMarks.lon })
    .from(holeMarks)
    .innerJoin(courses, eq(courses.id, holeMarks.courseId))
    .where(
      and(
        sql`${normSql(courses.name)} = ${norm(course.name)}`,
        sql`${normSql(courses.city)} = ${norm(course.city)}`,
        sql`${normSql(courses.state)} = ${norm(course.state)}`,
        or(eq(courses.sharedToCatalog, true), eq(holeMarks.userId, userId)),
      ),
    )
  return effectiveMarks(own, pooled)
}

export async function saveMark(userId: string, courseId: string, m: { hole: number; kind: 'tee' | 'green'; teeName: string; lat: number; lon: number; accuracyM: number }): Promise<void> {
  const teeName = m.kind === 'green' ? '' : m.teeName
  await db
    .insert(holeMarks)
    .values({ userId, courseId, holeNumber: m.hole, kind: m.kind, teeName, lat: m.lat, lon: m.lon, accuracyM: m.accuracyM })
    .onConflictDoUpdate({
      target: [holeMarks.userId, holeMarks.courseId, holeMarks.holeNumber, holeMarks.kind, holeMarks.teeName],
      set: { lat: m.lat, lon: m.lon, accuracyM: m.accuracyM, markedAt: new Date() },
    })
}

export async function deleteMark(userId: string, courseId: string, hole: number, kind: 'tee' | 'green', teeName: string): Promise<void> {
  await db
    .delete(holeMarks)
    .where(and(eq(holeMarks.userId, userId), eq(holeMarks.courseId, courseId), eq(holeMarks.holeNumber, hole), eq(holeMarks.kind, kind), eq(holeMarks.teeName, kind === 'green' ? '' : teeName)))
}
