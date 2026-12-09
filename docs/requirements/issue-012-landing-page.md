# Requirements — Issue 012: Landing Page

**Depends on:** Issue 003

## Scope
`/` landing page with the eight sections from the spec, inline waitlist form, meta tags in `index.html`, placeholder `/privacy` and `/terms` routes, shared `WaitlistForm` and `ComingSoon` components.

## Decisions
- Copy is used verbatim, as the spec instructs. **Flag:** the copy and the feature grid claim "Arccos shot data" / "Arccos integration", but ISSUE_INDEX v1.1 and CLAUDE.md state there is no Arccos in v1. The page therefore advertises a feature that does not exist; Bill decides whether to change it (three strings in `LandingPage.tsx`).
- Landing has its own sticky nav, so it sits outside `PublicShell`.
- The waitlist form is extracted into `src/components/WaitlistForm.tsx` and reused by `/waitlist`; the landing variant uses the label "What are you hoping to improve?".
- Visuals are CSS/SVG/emoji only; no images.
- Meta description/og tags are static in `index.html` (SPA; no SSR). No og:image.
