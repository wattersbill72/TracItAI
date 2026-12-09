# Requirements — Issue 024: Post-Round Form Entry

**Depends on:** Issues 022, 023

## Scope
- `/rounds/:id/enter` (`EnterShotsPage`): hole navigation (prev/next, jump selector, progress bar), score, fairway, GIR, putts and penalty steppers, optional shot list, notes, "stay on hole" toggle, auto-advance after save.
- `ClubPicker` with recent clubs (localStorage) and the full grouped club list (`src/lib/clubs.ts`).
- Distance: number input and a 0-300 yd slider (both write the same value). On a green lie the input is feet; it is stored as yards (feet / 3) per the #023 convention.
- API (all `withAuth`, all scoped by `userId`, session ownership checked first):
  - `GET /api/sessions/[id]` round, tee holes, overrides, hole summaries, shots.
  - `POST /api/sessions/[id]/holes/[n]/summary` upsert (201 create, 200 update); recalculates the hole's SG because the score decides whether the last shot holed out.
  - `POST /api/sessions/[id]/shots` single shot upsert by (hole, shot number); returns the shot with SG.
  - `PUT /api/sessions/[id]/holes/[n]/shots` replaces a hole's shot list in one batch (what the form uses).
  - `DELETE /api/sessions/[id]/shots/[shotId]`.
- `src/server/services/shotService.ts`: merges incoming shots with stored ones, computes SG with `computeHoleShotSG`, writes shots and SG columns in one `db.batch`.

## Decisions
- Existing shot rows are updated in place and never deleted and re-inserted, because `shot_clips` cascades on shot delete and clips will attach to shots in #031.
- Par comes from the course tee, not the request; fairway is forced null on par 3s; miss direction is kept only when the fairway was missed.
- Hole complete = score equals shots taken plus replayed penalty strokes (OB/water). Only then does the last shot count as holing out; otherwise its SG is null rather than guessed.
- Form saves shots before the summary so the score check sees them.
- Telemetry: `round.shot_entry_form` fires client-side once the last hole is entered; `round.hole_saved` fires server-side per hole.

## Gaps
- The shots table has no notes column, so per-shot notes from the spec are not stored; hole-level notes are.
- Shot SG needs a start distance. Shots entered without a distance (other than a tee shot, which defaults to the hole's yardage) get null SG.
- Request-level 400s for the new routes sit behind the database ownership lookup, so only auth, method and bad-id guards plus the Zod schemas were exercised without a database. Saves against Neon have not been run. The UI has not been opened in a browser.
