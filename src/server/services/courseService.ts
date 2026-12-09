import { randomUUID } from 'node:crypto'
import { and, asc, eq, ilike, sql } from 'drizzle-orm'
import type { TeeInput } from '../../lib/schemas/course'
import { db } from '../db'
import { courseHoles, courses, courseTees } from '../db/schema'

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export interface CourseDetail {
  id: string
  giId: string | null
  name: string
  city: string | null
  state: string | null
  country: string
  isManuallyEntered: boolean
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
  const [course] = await db
    .select()
    .from(courses)
    .where(and(eq(courses.id, courseId), eq(courses.createdBy, userId)))
    .limit(1)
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
