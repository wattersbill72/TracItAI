# Requirements — Issue 021: Course Library UI + Hole Override Per Session

**Depends on:** Issue 020

## Scope
`/courses` (library), `/courses/[id]` (detail: edit course, add/rename/delete tees, edit holes), `GET|PUT|DELETE /api/courses/[id]`, `POST /api/courses/[id]/tees`, `PUT|DELETE /api/courses/[id]/tees/[teeId]`, `GET|POST /api/sessions/[id]/hole-overrides`, and a reusable `HoleOverridesEditor` component.

## Decisions
- **Round-creation wiring is deferred to #022.** Round creation does not exist yet, so the override UI is built as a standalone controlled component (`src/components/HoleOverridesEditor.tsx`) plus the API; #022 mounts it in the round form and saves via `saveHoleOverrides`. The "when creating a round" acceptance item is not demonstrable until then.
- Overrides live in `session_hole_overrides` (migration `0003`, shipped with #020) and never touch `course_holes`. `POST` replaces the session's full set (empty array clears), one override per hole, `custom_note` requires text. The session must belong to the caller.
- Delete is blocked with 409 `COURSE_IN_USE` when any session references the course (sessions have a non-cascading FK, and deleting would orphan round history). Deleting a tee is likewise blocked with `TEE_IN_USE`, and the last tee cannot be deleted (`LAST_TEE`).
- Adding a tee: the new tee must have the same hole count as the course's existing tees; the UI pre-fills holes by copying the currently selected tee, which the user then edits hole by hole.
- Hole edits set `is_modified` and recompute the tee's total yards (#020).
- "Use in round" links to `/rounds/new?courseId=<id>`; #022 reads the param.
- Library search is client-side (name/city/state).
