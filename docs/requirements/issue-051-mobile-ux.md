# Requirements — Issue 051: Mobile UX

**Depends on:** Issues 016, 017

## Scope (code-level audit; nothing was run in a browser)
- `src/index.css`: below 768px or on a coarse pointer, inputs, selects and textareas are 16px (no iOS focus zoom) and 44px tall; buttons, `role=button` and `summary` are at least 44x44; checkboxes and radios are 20px. The rule is unlayered so it overrides `h-8`, `h-9` and `text-sm`. This covers the club picker, tag pills, review-queue angle and hole buttons, and shot-entry controls in one place.
- `index.html`: `viewport-fit=cover`, so the bottom tab bar's `env(safe-area-inset-bottom)` padding is non-zero on notched iPhones. Before this, the tab bar sat under the home indicator.
- New pages (trends, compare, sessions, range, short game) were built with 44px targets, `min-w-0` truncation and scroll containers for tables.
- Trends charts switch to fewer axis ticks and shorter height under 640px.
- Scorecard keeps its own horizontal scroll (`min-w-[520px]` inside `overflow-x-auto`); other tables sit in scroll containers.
- Video: `controls` and `playsInline` are set, so iOS Safari plays inline and offers native fullscreen. The arc overlay is not drawn in native fullscreen.

## Not verified
- No device or emulator run. The checklist in the issue (390px viewport, one-thumb shot entry, bottom bar on all iPhone sizes) needs a manual pass.
- A blanket 44px minimum can widen dense rows; the hole grid and shot-entry rows are the first places to check.
