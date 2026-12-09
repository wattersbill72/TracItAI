# Requirements — Issue 009: Password Reset

**Depends on:** Issue 006

## Scope
1. `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`.
2. Pages `/forgot-password` and `/reset-password/:token`; redirect to `/login` with "Password updated. Please log in."

## Decisions
- Forgot-password always returns the same 200. A reset email is sent only for an existing, active account. Requesting a new link marks that user's earlier unused links as used, so only one link is live.
- Token: 32 random bytes, SHA-256 hash stored in `password_reset_tokens`, 1 h expiry, single use. Reset claims the token with a conditional `UPDATE ... WHERE used_at IS NULL AND expires_at > now()` before changing the password, then revokes every refresh token for the user.
- A token is burned even if the password update then fails; the user requests another link.
- Per-IP limit of 5 requests / 15 min on forgot-password (same in-memory limiter and caveat as login).
- Response timing differs slightly between known and unknown emails (an email is sent for known ones). Not equalized in v1; Vercel Functions cannot defer work after the response without `waitUntil`, which would need a new dependency.
- The reset page cannot pre-validate the token (no validate endpoint in the spec); an expired or used link surfaces on submit with a link back to `/forgot-password`.
- `trackEvent('auth.password_reset')` fires client-side on success.
