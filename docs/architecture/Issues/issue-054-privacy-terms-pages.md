# Issue 054 — Privacy Policy and Terms of Service Pages

**Phase:** 11 — Polish
**Labels:** `ui-ux`, `enhancement`
**Depends on:** Issue 012 (landing page)
**Branch:** `feature/issue-054-privacy-terms-pages`

---

## Objective

Replace the `ComingSoon` placeholders at `/privacy` and `/terms` (`src/router.tsx`) with real, public pages. The landing page links to both; they must carry real content before any public or invite-wave launch.

---

## Acceptance Criteria

- [ ] `/privacy` and `/terms` render static content pages; no `ComingSoon` usage remains for these routes
- [ ] Pages are public (no auth), responsive (desktop, iPad, iPhone), and use existing Tailwind primitives
- [ ] Shared `LegalPage` layout component: title, "Last updated" date, table of contents, readable line length
- [ ] Privacy Policy covers, at minimum: data collected (account, round/shot data, GoPro video clips, voice audio and transcripts); processors (Vercel, Neon, AWS Transcribe/Bedrock, Modal, Resend, Golf Intelligence API); video and audio retention; account deletion path (existing `deletion-request` endpoint); no sale of data; contact address
- [ ] Terms of Service covers: invite-only access, acceptable use, user content ownership and licence to process it, AI-output disclaimer (analysis is not professional coaching), availability, termination, limitation of liability, governing law
- [ ] Footer links on landing page and in-app (settings) point to both pages
- [ ] `TitleManager` sets correct document titles
- [ ] Content lives in `src/app/legal/` as TSX or markdown-in-TS; no new dependencies

---

## Open items (owner decision)

- Final legal text must be reviewed by counsel; ship a drafted version and mark "Last updated" from a constant
- Governing law and contact email
- Whether Arccos wording is needed now (no; integration is disabled)

---

## Out of scope

Cookie banner (auth cookies are strictly necessary; telemetry is first-party), consent-gating at registration.
