# Requirements — Issue 008: Invite System

**Depends on:** Issue 007

## Scope
1. `POST /api/admin/invites` (`withAdmin`) — create invite, email it. Other methods return 405 (list/revoke/resend belong to #014).
2. `GET /api/auth/invite/validate/[token]`.
3. `POST /api/auth/register` — account from invite; auto-login.
4. `/invite/:token` page.
5. Invite email template, shared `passwordSchema`, `tokenService` helpers `generateOpaqueToken` / `sha256Hex`.

## Decisions
- **Schema change:** `invites.name` (nullable) + migration `0001_invites_name.sql`. The spec has admin-supplied `name` and the validate endpoint returning it, but the table had no column. **Run `npm run db:migrate` before using invites.**
- Name pre-fill: admin-supplied name, else the waitlist row's name for that email. Creating an invite for a waitlist email sets that row to `invited`.
- Inviting an email that already has an account returns 409 `EMAIL_TAKEN` (admin-only endpoint, so no enumeration concern).
- Token: 32 random bytes base64url; SHA-256 hash stored; raw token only in the email link (`APP_URL/invite/<token>`); 48 h expiry.
- Register claims the invite first with a conditional `UPDATE ... WHERE used_at IS NULL AND expires_at > now()`, then inserts the user; if the insert hits the unique email constraint the claim is reverted and `EMAIL_TAKEN` returned. (Neon HTTP driver has no multi-statement transactions.)
- Account email comes from the invite, never from the request body; `registerSchema` is now `{ token, name, password }`.
- Password rule (shared): 8+ chars, 1 uppercase, 1 number.
- API responses carry `email` in the user object in addition to the spec's `{ id, name, role }` (needed by the auth store/settings); login updated to match.
- Email copy drops the Arccos reference (not in v1).
- `trackEvent('auth.register')` fires client-side.
