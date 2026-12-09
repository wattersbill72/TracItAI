# Requirements — Issue 019: Golf Intelligence API Client + Course Search

**Depends on:** Issue 016

## Scope
`golfIntelligenceService.ts` (typed client, cache), `GET /api/courses/search`, `GET /api/courses/gi/[giId]/scorecard`.

## Decisions
- **API shape is assumed, not verified.** No Golf Intelligence documentation or key was available. The client calls `GET {BASE}/v1/courses?name=&state=` and `GET {BASE}/v1/courses/{id}/scorecard` with `Authorization: Bearer <key>`, and normalizes responses tolerantly (accepts `id|course_id`, `name|course_name`, `yards|length`, etc.). **When the key arrives, confirm endpoints, auth header and field names against a real response and adjust `golfIntelligenceService.ts`; the types and normalizers are the only place that changes.**
- **Cache:** new table `gi_course_cache` (migration `0002_gi_course_cache.sql`; run `npm run db:migrate`) holds the normalized scorecard per `gi_id`, permanently. The spec's "check `courses` first" design would make `courses` a cross-user shared cache, which conflicts with per-user scoping of user data (CLAUDE.md). The cache holds public reference data only; each user's own `courses` rows (#020) are copies they can edit privately. One API pull per course across all users.
- `GET .../scorecard` returns `{ course: { giId, name, city, state, country, tees }, source: 'cache' | 'api' }`; there is no DB `id` yet because nothing is saved to a user's library until #020.
- `cachedLocally` in search = the course is in `gi_course_cache` or already in the caller's library.
- Dev without a live key: set `GOLF_INTELLIGENCE_API_KEY=dev-placeholder` (env validation requires a non-empty value). Search then returns `[]` without any network call; scorecard returns 503 `GI_UNAVAILABLE`.
- Failures (network, timeout 10 s, non-2xx, unparseable body) become `GIUnavailableError` -> 503. No retries: calls are credit-billed.
- Every real API call records a `course.api_lookup` telemetry event server-side (`kind`, `ok`). The key is only read inside the service, never returned or logged.
- Search limit: 10 per user per minute (in-memory, same caveat as other limiters); cached/local-only responses still count.
