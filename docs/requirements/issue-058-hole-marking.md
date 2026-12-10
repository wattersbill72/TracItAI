# Requirements — Issue 058: Tee and Green Marking

## Built
- `hole_marks` table (migration `0010_hole_marks.sql`): one mark per user, course copy, hole, kind (`tee`/`green`) and tee name (`''` for greens); lat, lon, accuracy.
- `src/lib/geo.ts` (pure, tested): great-circle distance in metres/yards; `consensus()` = position at least two different users agree on within 25 m (median of the best cluster); `MAX_MARK_ACCURACY_M = 20`.
- `markMath.effectiveMarks` (pure, tested): the user's own marks, plus agreed shared positions where they have none. Tee marks match by tee name, case-insensitive.
- `GET/PUT/DELETE /api/courses/[id]/marks` (withAuth; course must be the caller's). PUT rejects fixes worse than 20 m with 422 `GPS_INACCURATE`; validates hole and tee. Shared positions pool marks across users' copies of the same course (name + city + state) that are shared to the catalog; only coordinates and a user count leave the server.
- `HoleMarker` UI: "Mark tee" / "Mark green" on the round hole screen and a GPS marks column on course detail. Watches GPS up to 8 s and takes the best fix (stops early at 8 m). Shows GPS tee-to-green length when both are marked.
- Hole API now returns `courseId` and `teeName`. Event `course.hole_marked`.

## Not covered
- Pin position per round, and map display/adjust (#060).
- Automatic distances from clip GPS (#059).
- Not exercised on a device or against a live database here; GPS behaviour in iOS Safari needs a field check (HTTPS and permission prompt).
- Marks made on a course that is not shared never contribute to other golfers' consensus.
