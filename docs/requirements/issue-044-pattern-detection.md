# Requirements — Issue 044: Pattern Detection Engine

**Depends on:** Issue 042

## Scope
- `pattern_insights` table (migration `0006_pattern_insights.sql`). Adds `pattern_key` beyond the spec so a dismissed card is not regenerated for 30 days.
- `patternMath.ts`: pure detection for the five types. `patternService.ts`: loads the caller's last 180 days of round shots, runs detection, replaces active cards.
- `POST /api/trends/generate-insights` (caller only), `GET /api/trends/patterns`, `DELETE /api/trends/patterns/[id]` (soft dismiss).
- `GET /api/cron/insights`: daily Vercel Cron (09:17 UTC) for users with a round in the last 90 days, guarded by `CRON_SECRET`.

## Thresholds (assumptions where the spec is silent)
- Floor: 15 shots for any pattern. Cause-effect: cause on at least 5 shots, phi at least 0.40 (same as the correlation table), P(effect | cause) at least 40%; alert above 60%.
- Back nine: 15 shots per nine; alert when the back-nine pull rate is 10+ points higher. "10%" is read as percentage points.
- Mental gap: `committed` vs `tentative`, 5 shots each and 15 overall, at least 0.25 SG per shot apart.
- Club outlier: pull rate 20+ points above all other clubs pooled (the spec example compares to irons; pooled is simpler and needs less data).
- Improvement: last four rounds; pooled oldest two vs newest two, at least a quarter relative and 5 points absolute drop, from a starting rate of at least 10%.
- At most 8 cards, alerts first.

## Acceptance
- [x] Table and migration
- [x] Five pattern types, severities alert / insight / info
- [x] Dismissed cards stay suppressed 30 days
- [x] 15-shot floor
- [x] On-demand and daily cron generation
- [x] `GET /api/trends/patterns`

## Notes
- On-demand: the trends page calls `generate-insights` when no cards exist or the last run is over 24 hours old. There is no "round confirmed" event to hook.
- `CRON_SECRET` (16+ chars) must be set in Vercel; Vercel sends it as a bearer token. Unset returns 503.
