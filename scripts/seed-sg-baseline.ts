import { sql } from 'drizzle-orm'

// Broadie baseline: expected strokes to hole out from (lie, distance_yards).
// Source: Every Shot Counts (2014) + ShotLink updates, as specified in issue #004.
// Format: [lie, distance_yards, expected_strokes]
const BROADIE_BASELINE: [string, number, number][] = [
  // Tee
  ['tee', 100, 2.72], ['tee', 150, 2.94], ['tee', 175, 3.03],
  ['tee', 200, 3.12], ['tee', 225, 3.22], ['tee', 250, 3.32],
  ['tee', 275, 3.41], ['tee', 300, 3.5], ['tee', 350, 3.68],
  ['tee', 400, 3.86], ['tee', 450, 4.04], ['tee', 500, 4.22],
  ['tee', 550, 4.39], ['tee', 600, 4.55],
  // Fairway
  ['fairway', 10, 2.4], ['fairway', 20, 2.6], ['fairway', 30, 2.75],
  ['fairway', 50, 2.91], ['fairway', 75, 3.04], ['fairway', 100, 3.17],
  ['fairway', 125, 3.28], ['fairway', 150, 3.39], ['fairway', 175, 3.5],
  ['fairway', 200, 3.6], ['fairway', 225, 3.71], ['fairway', 250, 3.82],
  // Rough
  ['rough', 10, 2.5], ['rough', 20, 2.65], ['rough', 30, 2.82],
  ['rough', 50, 3.0], ['rough', 75, 3.16], ['rough', 100, 3.3],
  ['rough', 125, 3.43], ['rough', 150, 3.56], ['rough', 175, 3.69],
  ['rough', 200, 3.81], ['rough', 225, 3.93], ['rough', 250, 4.05],
  // Sand
  ['sand', 5, 2.57], ['sand', 10, 2.6], ['sand', 20, 2.73],
  ['sand', 30, 2.88], ['sand', 50, 3.09], ['sand', 75, 3.33],
  ['sand', 100, 3.56], ['sand', 125, 3.76], ['sand', 150, 3.96],
  // Recovery
  ['recovery', 10, 2.83], ['recovery', 20, 3.04], ['recovery', 30, 3.22],
  ['recovery', 50, 3.55], ['recovery', 75, 3.92], ['recovery', 100, 4.27],
  // Green (distance in yards)
  ['green', 1, 1.83], ['green', 2, 1.94], ['green', 3, 2.02],
  ['green', 5, 2.14], ['green', 8, 2.26], ['green', 10, 2.33],
  ['green', 15, 2.43], ['green', 20, 2.51], ['green', 25, 2.57],
  ['green', 30, 2.63], ['green', 40, 2.72], ['green', 50, 2.8],
  ['green', 60, 2.88],
]

async function seedSGBaseline() {
  if (!process.env.DATABASE_URL) {
    console.error('ERROR: DATABASE_URL environment variable not set')
    process.exit(1)
  }
  const { db } = await import('../src/server/db')
  const { sgBaseline } = await import('../src/server/db/schema')

  console.log(`Seeding ${BROADIE_BASELINE.length} SG baseline entries...`)
  await db
    .insert(sgBaseline)
    .values(
      BROADIE_BASELINE.map(([lie, distanceYards, expectedStrokes]) => ({
        lie,
        distanceYards,
        expectedStrokes: expectedStrokes.toString(),
      })),
    )
    .onConflictDoUpdate({
      target: [sgBaseline.lie, sgBaseline.distanceYards],
      set: { expectedStrokes: sql`excluded.expected_strokes` },
    })
  console.log('SG baseline seeded successfully.')
}

seedSGBaseline().then(
  () => process.exit(0),
  (err) => {
    console.error('Seed failed:', err instanceof Error ? err.message : err)
    process.exit(1)
  },
)
