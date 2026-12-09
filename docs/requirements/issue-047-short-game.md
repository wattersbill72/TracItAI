# Requirements — Issue 047: Short Game Module

**Depends on:** Issue 046

## Scope
- `/short-game` and `/short-game/:id`: shot types chip, pitch, flop, bunker, putt; distance slider 0–50 yds (chip, pitch, flop, bunker) or 0–60 ft (putt); club chips restricted to wedges (PW, GW, SW, LW) or the putter.
- Validation lives in `src/lib/schemas/practice.ts` and is enforced server-side too.
- Storage: yards in `distance_yards`, putt feet in `pin_distance_feet`, a made putt or holed chip is `shot_result = 'holed'`, putts carry lie `green`, bunker shots lie `sand`.
- Session summary: chips grouped by club and 5-yard band; putts by distance band (0–5, 5–10, 10–15, 15–30, 30+ ft) with made percentage.
- Camera note on the entry form. Short-game shot pages explain that no ball arc is drawn.

## Gap
- "Putter path metric (from CV) replaces ball arc": not built. It needs a Modal change (putter-head tracking) that this issue's spec does not define. Putts get the normal swing analysis only.

## Acceptance
- [x] All except the putter path metric.
