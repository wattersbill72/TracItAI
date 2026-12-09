# Requirements — Issue 010: Frontend Auth State

**Depends on:** Issues 006–009

## Scope
`useAuthStore` (user, accessToken, isLoading, isAuthenticated), `src/lib/api.ts` (auth header, 401 -> refresh -> retry once, typed `ApiError`), `useAuth`, silent refresh on app load and every 14 min, `ProtectedRoute`, `AdminRoute`; AppShell wired to real user/logout; LoginPage moved onto `useAuth`.

## Decisions
- `POST /api/auth/refresh` now also returns `user` (additive to the spec's `{ accessToken }`). Without it, a page reload would restore a token but not know the user's name or role (needed for AdminRoute and the user menu) and would need an extra `/api/users/me` GET that is not in the spec.
- Access token lives in memory only; the httpOnly refresh cookie is the sole persistence.
- All refresh calls go through one in-flight promise (`refreshSession`), so the app-load refresh, the 14-min timer and a 401 retry never present the same rotating cookie twice.
- `isLoading` starts true and clears once the first refresh attempt settles; guards show a spinner meanwhile.
- On refresh failure the store is cleared; `ProtectedRoute` then redirects to `/login` reactively (no hard navigation).
- `authApi.ts` (login/logout/register/reset calls, unauthenticated) shares the `ApiError` and fetch core from `api.ts`.
- AppShell reads user/logout from `useAuth` (its optional props are removed).
- Browsers throttle timers in background tabs; the 401 -> refresh -> retry path covers a missed 14-min refresh.
