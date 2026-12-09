# Requirements — Issue 005: JWT Auth Middleware & Token Infrastructure

**Depends on:** Issue 002

## Scope
1. `src/server/middleware/auth.ts` — rewrite stub: `generateTokens`, `validateJWT`, `withAuth`, `withAdmin`, `setRefreshCookie`, `clearRefreshCookie`, plus `getRefreshCookie` and `AuthError` helpers for #006.
2. `src/server/services/tokenService.ts` — `createRefreshToken`, `validateAndRotateRefreshToken`, `revokeAllUserTokens`.

## Decisions
- Refresh token format: `<tokenRowId>.<secret>` (secret = 32 random bytes, base64url). The row id gives an indexed lookup; the secret is bcrypt-hashed in `refresh_tokens.token_hash`. A bare bcrypt hash cannot be looked up by value.
- Rotation: revoke via conditional `UPDATE ... WHERE revoked_at IS NULL RETURNING`, so two concurrent refreshes cannot both succeed (Neon HTTP driver has no transactions).
- Reuse detection: presenting an already-revoked token revokes all of that user's tokens.
- `validateAndRotateRefreshToken` returns `{ userId, role }` (spec says userId; role is needed to issue the next access token) and rejects inactive users.
- Access JWT: HS256 pinned, signed with `JWT_SECRET`, payload `{ sub, role, iat, exp }`. Email dropped from the payload per spec.
- `JWT_REFRESH_SECRET` is unused: refresh tokens are opaque and DB-validated, not JWTs. Env var stays in `env.ts` untouched.
- `withAuth` no longer maps handler exceptions to 401; they return 500 `INTERNAL_ERROR`. Auth is checked against the token only (no DB hit per request); deactivation takes effect at next refresh (<=15 min).
- Spec error codes replace the stub's (`MISSING_TOKEN` -> `TOKEN_MISSING`, etc.). Responses are always `{ error, code }`.
- Refresh bcrypt cost 10 (token is 256-bit random; cost 12 is for passwords).
- No test runner in repo and no new dependencies; verified with a throwaway tsx script.
