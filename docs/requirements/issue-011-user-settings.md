# Requirements — Issue 011: User Settings & Password Change

**Depends on:** Issue 010

## Scope
`PUT /api/users/me`, `PUT /api/users/me/password` (both `withAuth`, scoped to `req.user.id`), protected `/settings` page with profile and password sections. (#018 later builds out the full settings page.)

## Decisions
- "Current session maintained": the refresh cookie is scoped to `Path=/api/auth`, so the password endpoint never receives it and cannot tell which refresh token is the caller's. It therefore revokes every refresh token, issues a fresh pair for this device (new cookie, new access token returned as `accessToken`), and the client swaps the token in. Net effect matches the spec: other sessions die, this one continues. The response adds `accessToken` to the spec's `{ success: true }`.
- Wrong current password returns 400 `INVALID_PASSWORD` (not 401, which the API client would treat as an expired token).
- Failed current-password attempts are limited to 5 per user per 15 min (bucket `pwchange`, in-memory), because a stolen access token should not allow offline-speed guessing.
- New password follows the shared rule (8+, 1 uppercase, 1 number).
- Email is read-only; name is trimmed, 1–100 chars.
- Name in the nav now links to `/settings`.
