# Requirements — Issue 050: Error and Empty States

**Depends on:** Issues 026, 043, 049

## Scope
- `QueryError` (`src/components/QueryError.tsx`): one error state for a failed query. No response → "Check your connection" with Retry; 404 → "{Subject} not found" with a back link; 5xx → "Something went wrong" with Retry, logged as `client.api_error`; other 4xx → the API message with Retry.
- `ErrorBoundary` around all routes: a render error shows "Something went wrong" with Reload, logged as `client.render_error`.
- `Skeleton` (`ui`) and `PageSkeleton`: used on round, hole and enter-shots loads, dashboard table, trends, sessions, practice. The admin telemetry page now uses the shared skeleton.
- Round, hole, shot and enter-shots pages no longer call every failure "not found"; a dropped connection now offers Retry.
- Dashboard, course library and the three admin pages show `QueryError` on a failed load, with Retry.

## Empty states (message, CTA)
| Page | Message | CTA |
|---|---|---|
| Dashboard | No rounds yet | Create your first round |
| Sessions | No sessions found (filters change the wording) | Start buttons in the header |
| Courses | No courses saved | Search for your home course |
| Trends | Trends unlock after 3 rounds | Start a round |
| Hole shots | No shots recorded for this hole | Add shots |
| Clip import, matched | No clips matched yet | Upload clips |
| Admin users | No users yet; send your first invite from Invites | text only |
| Admin waitlist | No waitlist entries | none |

## Gaps
- The admin users empty state points at the Invites page in text; the shared `Table` only takes a string.
- Mutation failures (save, delete) still show inline alerts; only loads got the retry treatment.
- Course detail, settings and the import page keep their existing inline error handling.
