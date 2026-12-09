# Requirements — Issue 034: Shot Detail

**Depends on:** Issue 033

## Scope
`/shots/:id` (`ShotPage`) and `GET /api/shots/[id]`, `PUT /api/shots/[id]` (edit club, distance, lie, result, pin distance; recalculates the hole's SG): HTML5 player (native controls and fullscreen), angle switcher when more than one clip is matched, 1x / 0.5x / 0.25x, arc overlay toggle (SVG drawn from `ball_flight_data` as chained beziers, green or amber by confidence, start, apex and landing markers, label), CV status polling every 10 s with "Analyzing video…", "Analysis unavailable" and Retry, metadata and SG panel, previous/next shot in the hole, inline edit, auto and manual tag panels, manual SG values. `src/lib/arc.ts` has unit tests.

## Decisions
- The SVG container takes the video's own aspect ratio once metadata loads, so the arc stays aligned to the picture with the video letterboxed.
- **"Arccos SG override"** is built as generic *manual strokes gained* (`PUT /api/shots/[id]/sg-override`, `sg_source = arccos_override`) because the product dropped Arccos in v1. Manual values are never overwritten by recalculation; "Use calculated" clears the flag (the numbers refresh when the hole is next saved).
- The `arc_overlay_blob_url` PNG from #041 is stored but not displayed; the live SVG is used so the arc can be toggled and scaled.
- Pre-trimmed clips (`trimmed_blob_url`) are used when present; nothing creates them yet, so the full clip plays.
- Untested in a browser; playback speed and overlay alignment need a manual check with a real clip.
