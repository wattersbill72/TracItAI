# Requirements — Issue 052: Performance

**Depends on:** Issues 043, 049

## Done
- **Bundle:** every page except the landing page is a lazy route; the landing waitlist form (zod, react-hook-form) and the Vercel Blob client load on demand. Initial JS went from 673 KB (198 KB gzip) to 337 KB (106 KB gzip). Recharts stays in its own chunks (trends, admin telemetry).
- **Cache TTLs** (`src/lib/queryTtl.ts`): course scorecard 24 h (edits invalidate), session lists 30 s, shot detail 5 min, trends and comparison 5 min. Telemetry and admin lists stay at 0 with their own refresh.
- **Indexes** (migration `0008_performance_indexes.sql`): `sessions (user_id, session_date)`, `shots (session_id, hole_number)`, `clips (user_id, session_id)`, `shot_clips (shot_id)` and `(clip_id)`, `clarification_queue (user_id, resolved_at)`.
- **Query audit:** no database call inside a loop or `map` in `api/` or `src/server/`. `GET /api/sessions` is paginated and fetches shot counts and scores for the page in two grouped queries. Trends and patterns batch tag lookups with `inArray`. The only per-item loop is the daily cron, one user at a time by design.
- **Video:** clip URLs load only on the shot page (`preload="metadata"`); no list renders a `<video>`.

## Not done
- Initial JS is 337 KB uncompressed, so "under 300 KB" holds only on a gzip basis (106 KB). React DOM, the router, TanStack Query and tailwind-merge account for most of it; getting under 300 KB raw would mean lazy-loading the app shell and adding a waterfall.
- Server-side thumbnails: no thumbnails exist (frame extraction is not built), so there is nothing to resize.
- Lighthouse ≥ 90: not run.
- Neon pooling: the app uses the Neon HTTP driver, which does not hold connections. For heavy concurrency set `DATABASE_URL` to the `-pooler` host in Vercel; nothing in code changes.
- No `EXPLAIN` was run against real data; the indexes follow the queries, not measured plans.

## Follow-up: Vercel functions crashing (100% error rate)
`package.json` had `"type": "module"`. Vercel compiles `api/*.ts` as ES modules in that case, and the extensionless relative imports (`../../src/server/db`) fail at load under Node's ESM rules. The `type` field is removed so functions compile to CommonJS. `eslint.config.js` and `vite.config.ts` became `.mjs` / `.mts` to stay ESM; the two tests that use top-level await became `.test.mts`.
Not confirmed against Vercel's runtime logs: this is the most likely cause, not a proven one.

## Addendum: CommonJS output for Vercel Functions

Vercel compiled `api/*.ts` with the root tsconfig (`module: ESNext`), emitting ESM `import` into `.js` files that Node loaded as CommonJS (no `"type":"module"`), so every function failed with "Cannot use import statement outside a module".
`api/tsconfig.json` now overrides `module: CommonJS`, `moduleResolution: Node10`, `esModuleInterop: true` for the functions only. The Vite client keeps the root config.
Verified locally: compiling with this config and `require()`-ing five handlers under Node succeeds.
