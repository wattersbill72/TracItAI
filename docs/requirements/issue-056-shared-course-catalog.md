# Requirements — Issue 056: Shared Course Catalog

## Built
- `GOLF_INTELLIGENCE_API_KEY` optional (`env.ts`); `giConfigured()` gates search and scorecard pulls. `.env.example` notes it.
- `courses.shared_to_catalog` (default true), migration `0009_course_catalog_sharing.sql`. Existing courses become visible to others; the per-course checkbox on the course page opts out (PUT `sharedToCatalog`).
- `catalogMath.ts` (pure, tested): groups by normalised name + city + state; representative = another user's entry with most tees, then newest; `holders` count; `inLibrary`.
- `courseService`: `searchCatalog`, `loadCatalogCourse`, `copyFromCatalog`. Catalog reads are the one deliberate cross-user read (course, tee, hole fields only; no user ids). All writes stay under the caller.
- `GET /api/courses/search` returns `{ catalog, courses, giUnavailable }`; Golf Intelligence failure does not fail the search.
- `POST /api/courses/catalog/copy`: duplicate check, copy as a manual course, event `course.catalog_copy`.
- Course setup page lists catalog results with "Use this course".

## Not covered
- No live database run in this environment: the migration and SQL are typechecked, not executed. Run `npm run db:migrate` on deploy.
- No moderation of shared entries.
- Existing users' courses become shared on migration; opt-out is per course.
