# Requirements — Issue 015: Admin Console — Telemetry Dashboard

**Depends on:** Issue 013

## Scope
`GET /api/admin/telemetry?range=7|30|90` (`withAdmin`) and `/admin/telemetry` (also `/admin`): metric cards, DAU line, rounds-per-day bar, CV success donut, top-errors table, recent-errors log (last 50), range filter, 60 s auto-refresh, skeleton loaders.

## Decisions
- **Dependency:** `recharts` added to `package.json`. It is the charting library named in CLAUDE.md's stack but was not installed. Charts are in a separate lazy-loaded chunk, so they stay out of the initial bundle.
- Only `users` (total) and `waitlist` (pending) come from outside `telemetry_events`, exactly as the spec's metric table says. Everything else reads `telemetry_events`; null `user_id` rows are excluded from user counts.
- `range` applies to DAU, rounds-per-day and the metric cards for rounds. The CV donut and top errors are fixed at 30 days per the spec. "Active this week" is a fixed 7 days.
- Daily series are zero-filled in UTC so charts have no gaps.
- **Error events:** `api.error` (properties `path`, `code`) is now recorded by `withAuth` when a handler throws (500). Other handlers that catch and return 500 themselves do not record yet; wire `recordEvent` into them as they are revisited. Auth 401/403s are not recorded (noise).
- Response adds `recentErrors` (last 50) to the spec shape for the error log.
- Producers of `round.import_completed`, `cv.job_completed`, `cv.job_failed` do not exist until the import/CV issues, so those widgets read 0 for now.
- `/admin` renders the telemetry page (architecture doc: `/admin` = telemetry overview).
