# Requirements — Issue 006: Login & Logout API + UI

**Depends on:** Issue 005

## Scope
1. `api/auth/login.ts`, `api/auth/logout.ts`, `api/auth/refresh.ts` — replace stubs.
2. `src/server/services/rateLimit.ts` — in-memory failed-login limiter (5 per IP per 15 min, key `sha256(ip)`).
3. `tokenService.revokeRefreshToken(raw)` for logout.
4. `src/app/auth/LoginPage.tsx`, minimal `src/stores/authStore.ts` and `src/lib/authApi.ts`.
5. `loginSchema`: password `min(1)` (login must not enforce password policy).

## Decisions
- Rate limiter is in-memory per function instance: it resets on cold start and is not shared across instances, so it is a speed bump, not a guarantee. Only failed attempts count; the check runs before the password check.
- Unknown email, inactive user and wrong password all return the same 401 `INVALID_CREDENTIALS`, and a dummy bcrypt compare runs for unknown emails to equalize timing.
- Emails are trimmed and lowercased on login (the seed stores lowercase; #008 registration must do the same).
- Client IP = first `x-forwarded-for` entry (set by Vercel's edge).
- `trackEvent` is client-only (it POSTs to `/api/telemetry`, which does not exist yet), so `auth.login` / `auth.login_failed` fire from LoginPage. They no-op until the telemetry endpoint lands.
- Refresh reuse detection (#005) gets a 10-second grace window: re-presenting a token revoked less than 10 s ago is rejected without revoking all sessions. Without it, two tabs or a StrictMode double effect refreshing concurrently would log the user out everywhere.
- Client refresh calls are de-duplicated through one in-flight promise.
- Auth store is minimal (access token in memory only, never persisted). #010 extends it and builds the real API client. `/waitlist` and `/forgot-password` links point to routes built in #007 and #009.
- Already-authed check on `/login`: access token in store, else one silent `POST /api/auth/refresh`.
