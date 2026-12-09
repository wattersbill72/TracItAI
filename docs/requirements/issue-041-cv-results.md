# Requirements — Issue 041: CV Results Write

**Depends on:** Issues 039, 040

## Scope
`src/server/services/cvService.ts` (`applyCvResult`): stores `ball_flight_data` and the pose JSON by angle, replaces the shot's *unreviewed* `auto_cv` tags with the new measurements (tags the user already accepted or rejected are kept), uploads the arc overlay PNG to `arc-overlays/<shotClipId>.png`, sets `cv_processing_status = complete`, records telemetry. A `failed` callback stores the error and sets `failed`.

## Decisions
- The overlay PNG is rendered in Modal (`render_arc_overlay`, Catmull-Rom spline through points above 0.3 confidence, start and landing circles, apex marker, green for mean confidence of 0.5 or more, amber below) and sent base64 in the callback, validated as a PNG before upload. The shot page also draws a live SVG arc from `ball_flight_data` (#034), so a missing PNG is not fatal.
- The callback runs `applyCvResult` in one `db.batch`.
- The overlay is a public blob, like clips.
- Not run end to end.
