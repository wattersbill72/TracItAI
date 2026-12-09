import { sql } from 'drizzle-orm'
import { baselineRows } from '../src/lib/sg-baseline'

// The TypeScript table in src/lib/sg-baseline.ts is the source of truth; this copies it into the
// sg_baseline table for admin visibility. Green rows are stored as lie 'green_ft' (distance in feet).
async function seedSGBaseline() {
  if (!process.env.DATABASE_URL) {
    console.error('ERROR: DATABASE_URL environment variable not set')
    process.exit(1)
  }
  const { db } = await import('../src/server/db')
  const { sgBaseline } = await import('../src/server/db/schema')

  const rows = baselineRows()
  console.log(`Seeding ${rows.length} SG baseline entries...`)
  // Remove rows from the earlier hand-typed seed whose distances no longer exist in the table.
  await db.delete(sgBaseline)
  await db
    .insert(sgBaseline)
    .values(rows.map((r) => ({ lie: r.lie, distanceYards: r.distance, expectedStrokes: r.expectedStrokes.toString() })))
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
