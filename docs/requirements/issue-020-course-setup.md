# Requirements — Issue 020: Course Setup

**Depends on:** Issue 019

## Scope
`POST /api/courses` (from Golf Intelligence), `POST /api/courses/manual`, `PUT /api/courses/[id]/holes/[holeId]`, `/courses/new` (search -> review/edit -> save, or manual entry). Shared zod schemas in `src/lib/schemas/course.ts`; `courseService.ts`. (`GET /api/courses` list lives with #021's UI but is in the same file.)

## Decisions
- Per-user library: each save creates the user's own `courses`/`course_tees`/`course_holes` rows from the cached scorecard (no extra Golf Intelligence call). Hole edits are private to that user. All reads filter on `created_by = req.user.id`; foreign ids return 404.
- Inserts are one atomic `db.batch` (course + tees + holes) with ids generated in code; no partial courses on failure.
- `POST /api/courses` accepts optional `edits` (name/city/state and per-hole par/yards/handicap) so edits made in the review step save in the same request; edited holes get `is_modified = true`. `selectedTees` filters which tees are kept (at least one required).
- Duplicate detection (same name + city, case-insensitive, or same GI id, in the caller's library) returns 409 `DUPLICATE_COURSE` with `existingId`; the client warns and can resend with `allowDuplicate: true`.
- Manual entry validation: 1–8 tees with unique names; 9 or 18 holes, contiguous numbering, par 3–6, yards 1–1000, handicap 1–18, rating 50–90, slope 55–155. Tee total yards = entered value, else the sum of hole yards if all present.
- GI values of 0 (missing) are stored as null.
- Tee add/rename/delete after creation is #021 (course detail). In the manual form tees are added/renamed/removed before save, minimum one.
- Telemetry: `course.api_lookup` is recorded server-side per real API call (#019); `course.manual_entry` on the manual path.
