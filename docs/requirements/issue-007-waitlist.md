# Requirements — Issue 007: Waitlist Signup

**Depends on:** Issues 005, 006

## Scope
1. `api/auth/waitlist.ts` — public POST; insert, confirmation email, uniform response.
2. `src/server/services/emailService.ts` — single Resend integration (`sendEmail`) + waitlist template. Later issues add templates here.
3. `src/app/auth/WaitlistPage.tsx` at `/waitlist` (public route).
4. `waitlistSchema`: name required (max 100), message max 280.
5. `rateLimit.ts`: buckets (`rateLimitKey(ip, bucket)`) and shared `clientIp`.

## Decisions
- Duplicate email: insert is `ON CONFLICT DO NOTHING`; the email is sent only when a row was inserted (a repeat submit cannot be used to spam an address). Response is identical either way.
- Email failure does not fail the request: the signup is stored and the user sees success; the error is swallowed server-side.
- Public email-sending endpoints are limited to 5 requests per IP per 15 min (same in-memory limiter as login; same cold-start caveat).
- Email copy deviates from the spec template: it drops "Arccos data" (no Arccos in v1, per CLAUDE.md/ISSUE_INDEX) and says GoPro footage plus shot data.
- User-supplied name is HTML-escaped in the email body. Emails are trimmed and lowercased.
- `trackEvent('waitlist.signup')` fires client-side (telemetry endpoint arrives in #015).
