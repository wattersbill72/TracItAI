# Requirements — Issue 013: Admin Console — User Management

**Depends on:** Issue 010

## Scope
`GET /api/admin/users`, `PUT /api/admin/users/[id]`, `/admin/users` page; telemetry groundwork (below).

## Decisions
- **Telemetry groundwork (needed for "Last login"):** the users table has no last-login column, and `trackEvent` posts to an endpoint that did not exist. Added `src/server/services/telemetryService.ts` (`recordEvent`, never throws), `POST /api/telemetry` (public, optional bearer for user attribution, event-name allowlist pattern, primitive-only properties, 60 requests/min/IP), and server-side `auth.login` / `auth.login_failed` events in the login handler (the client no longer sends those two). `lastLoginAt` = latest `auth.login` event for the user, so it is null until a user logs in after this deploy.
- `roundCount` = count of `sessions` rows with `type = 'round'` for that user.
- Guard rules for `PUT`: deactivating or demoting a system account or yourself returns 403 `FORBIDDEN`. Activating and promoting are always allowed. Deactivation also revokes the user's refresh tokens (access tokens remain valid until their 15-min expiry; there is no per-request DB check).
- Row actions disable with a tooltip (`title`) when blocked. Destructive actions (deactivate) and promotion both go through a confirmation modal.
- `/admin/users` filtering is client-side as specified.
- Guard rules apply the system-account check to the target row from the DB, never trusting the client.
