# Requirements — Issue 059: Automatic Shot Distance From GoPro GPS

## Built
- `gpmf.ts` now also reads GPS precision (GPSP) and fix (GPSF) for GPS5 cameras, and GPS9 (HERO11 and later: position, DOP, fix). Result adds `gpsDop`, `gpsFix`. Tested on synthetic files only.
- Migration `0011_gps_auto_distance.sql`: `clips.gps_lat/gps_lon/gps_dop/gps_fix`, `shots.distance_source`. The clip pipeline stores GPS with the other GPMF fields.
- `src/lib/autoDistance.ts` (pure, tested): yards from the clip point to the green mark. Rules: fix at least 2D and DOP at most 4; lie is not tee, green or fringe; result between 30 and 650 yards; fills only an empty distance, or one it computed earlier. A user-entered distance is never replaced.
- `gpsDistanceService.applyGpsDistances`: for a round's confirmed shots, uses the clip linked to exactly one shot (a multi-shot clip is ambiguous, and unreviewed sibling drafts count), sets `distance_yards` + `distance_source = 'gps'`, then recalculates SG on changed holes. Runs after shot save (form, voice, hole save), draft confirm, and when a green mark is saved (refreshes GPS values on all of the user's rounds at that course).
- Label survives a re-save only while the distance is unchanged; any edit (shot edit or form) makes it entered. Shot list and shot page show "(GPS)".

## Limits
- GPS is the clip's start point, and the camera sits near the golfer, so expect roughly 5-10 m (6-11 yards) of error. Fine for approach shots; tee shots keep scorecard yardage and short game keeps entered distances.
- The green mark is the green centre, not the pin.
- GPS9 layout and HERO11+ behaviour are written from the GoPro format description, not verified against a real file. If a real clip shows no GPS, send one and the parser gets fixed against it.
- Not run against a live database or real clips.
