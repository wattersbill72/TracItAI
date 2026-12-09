# Requirements — Issue 054: Privacy and Terms Pages

## Scope
- `src/app/legal/LegalPage.tsx`: shared layout (title, last-updated, contents list, sections with anchors).
- `PrivacyPage.tsx`, `TermsPage.tsx`: draft content per the issue; constants (date, contact email, governing law) in `content.ts`.
- `/privacy` and `/terms` routes lazy-load the pages; `ComingSoon` no longer used by the router.
- Links: landing footer (existing), `PublicShell` footer (new), Settings page (new).
- `TitleManager` already mapped both routes.

## Decisions needed from owner
- Draft text is not legal advice; counsel review before public launch.
- `LEGAL_CONTACT_EMAIL` (support@tracitai.com) and `LEGAL_GOVERNING_LAW` (Texas) are placeholders; confirm or change in `content.ts`.
