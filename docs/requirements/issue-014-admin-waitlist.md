# Requirements — Issue 014: Admin Console — Waitlist & Invites

**Depends on:** Issue 013

## Scope
`GET /api/admin/waitlist`, `POST /api/admin/waitlist/[id]/invite|reject`, `GET /api/admin/invites`, `POST /api/admin/invites/[id]/resend`; pages `/admin/waitlist` and `/admin/invites`; pending-invite badge in the admin nav. `POST /api/admin/invites` (from #008) is refactored onto a shared `inviteService`.

## Decisions
- Invite creation and resend live in `src/server/services/inviteService.ts`, used by all three entry points.
- Waitlist invite/reject only act on `pending` entries (409 otherwise). Rejecting sends no email.
- Resend works on any unused invite (expired or still pending): it rotates the token and expiry in place and re-sends, so the old link stops working. Used invites cannot be resent (409).
- Invite status is computed: `used` if `used_at`, else `expired` if past `expires_at`, else `pending`.
- If the invite is stored but the email fails, the API returns 502 `EMAIL_FAILED` and the UI says so; Resend recovers it.
- Admin routes moved to folder form (`api/admin/invites/index.ts`, `api/admin/waitlist/index.ts`) so `[id]` subroutes sit beside them.
- Nav badge counts pending invites from the same query the invites page uses.
