# Requirements — Issue 023: Strokes Gained Engine

**Depends on:** Issue 002

## Scope
`src/lib/sg-baseline.ts` (table), `src/lib/sg.ts` (pure functions), `src/lib/sg.test.ts` (node:test, run with `npm test`), `scripts/seed-sg-baseline.ts` now seeds from the same table.

## Decisions
- **The baseline numbers are approximate and unverified.** The spec's table is labelled illustrative and says to implement Broadie's published values; I have no access to the book or ShotLink data. The table is written from recalled PGA Tour averages (e.g. tee 400 yd ≈ 3.99, putt 10 ft ≈ 1.61), with anchors added at short distances, and recovery estimated as roughly rough + 0.4. Treat SG outputs as indicative until the table is checked against the published source; every number lives in `sg-baseline.ts` and nothing else needs to change.
- Single source of truth: the TypeScript constant. The DB `sg_baseline` table is a seeded copy for admin visibility only; the seed script reads the constant, replacing the divergent hand-typed list from #004. Green rows are stored with lie `green_ft` (distance in feet) so the integer `distance_yards` column is not misused for feet; the old seed's unit-less `green` rows are removed by the seed.
- Units: distances are yards everywhere except green lookups, which are feet (`yards * 3`). `calculateShotSG(startLie, startDistanceYards, endLie, endDistanceFeet)` takes the end distance in feet always, as specced.
- Shot data convention (used by the shot APIs): `distance_yards` = distance to the pin before the shot (tee shots default to the hole's yardage); `lie` = lie at address; `shot_result` = where the ball finished; `pin_distance_feet` = distance to the pin after the shot when it finished on the green. Putts store their feet as yards (feet / 3).
- A shot's end state comes from: `holed`; else, for green results, `pin_distance_feet` or the next shot's start; else the next shot's start (lie + distance); the last shot of a hole only counts as holing out when the hole is marked complete. Otherwise SG is `null` (not guessed).
- OB / water: the stroke is replayed, so `SG = E(start) - E(next start) - 2` (the stroke plus the penalty).
- Category rules follow the spec literally (shot 1 on par 4/5 -> off the tee; green -> putting; fringe, sand or <= 30 yd -> around the green; otherwise approach). **Known edge:** a long fairway-bunker shot is literally "sand" and lands in around-the-green; par-3 tee shots land in approach.
- Interpolation is linear; beyond the table's far end it extrapolates the last slope, below the near end it clamps to the first value; distance 0 = holed = 0 strokes.
- No test runner was installed; tests use Node's built-in `node:test` through `tsx`, adding no dependency.
