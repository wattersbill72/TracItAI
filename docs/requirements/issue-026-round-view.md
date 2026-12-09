# Requirements — Issue 026: Round View

**Depends on:** Issues 022, 024

## Scope
- `/rounds/:id` (`RoundPage`): header with course, tee, date and conditions; inline edit (date, weather, temperature, wind) via `PUT /api/sessions/[id]`.
- Stats card: score and to-par, FIR, GIR, putts, SG by category and total (shown only when shots carry SG). All computed client-side from data already returned by `GET /api/sessions/[id]` in `src/lib/roundStats.ts`, which has unit tests.
- Scorecard grid split Out/In, scores colour-coded: birdie or better green, par neutral, bogey amber, double or worse red.
- Hole list with entry status (complete = score entered; partial = shots or summary without a score; not started) and shot counts. Each row links to `/rounds/:id/enter?hole=N`.
- Quick actions: Enter/Continue entering data, Import clips.
- `GET /api/sessions/[id]` gained `clipCount`.

## Deviations
- **Response shape:** the spec's nested `holes[].summary` and `stats` object is not built server-side. #024 already returns the flat shape (`holes`, `holeSummaries`, `shots`), and stats are derived in the client. The spec's `shotCount` per hole is derived the same way.
- **Hole link target:** the spec links to `/rounds/:id/holes/:n`, which no issue builds. Rows link to the entry form on that hole instead. The placeholder route remains.
- **Not built yet:** per-hole clip status ("matched / pending / none") needs clip-to-hole matching from #031, and the "Review voice data" panel needs the draft-shot store from #025/#030. The page shows a session-level clip count only.
- Date edits use the same validation as creation (real calendar date, at most two days ahead).
- Not run against a database or in a browser.
