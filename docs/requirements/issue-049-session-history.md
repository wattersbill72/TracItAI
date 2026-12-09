# Requirements — Issue 049: Session History

**Depends on:** Issues 026, 046

## Scope
- `/sessions` (also serves `/rounds`): type filter (all / rounds / range / short game), from and to dates, 20 per page with previous / next, a row per session (date, type icon, course or focus, key stat, view, delete).
- `GET /api/sessions?type=&from=&to=&page=&limit=` returns `{ sessions, rounds, total, page, pages }`. `rounds` is the round-only subset, kept for older callers.
- Key stat: round = score and strokes over par (with hole count when under 18); practice = shot count.
- `DELETE /api/sessions/[id]`: soft delete via `sessions.deleted_at` (column from migration 0007), behind a confirmation modal.

## Soft delete
A deleted session, its shots and its clips disappear everywhere:
`loadOwnedSession` (so every session route 404s), the session list, dashboard (recent, stats, pending clip reviews), trends and correlations, the pattern engine and cron, range-vs-course comparison, shot and tag lookups, hole overrides.
- Course and tee deletion checks still count deleted sessions, so a course used only by a deleted round cannot be removed (the foreign key would block it).
- Rows are never purged. There is no restore screen.

## Acceptance
- [x] All items above.
