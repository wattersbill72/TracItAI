# Requirements — Issue 022: Round Creation Flow

**Depends on:** Issue 021

## Scope
`POST /api/sessions` (round) and the five-step `/rounds/new` flow (course, details, cameras, hole conditions, review). Mounts #021's `HoleOverridesEditor`.

## Decisions
- `sessions` has no cameras column and the spec says the sync checkbox is only "logged", so `camerasConfigured` is recorded as a property on the `round.created` telemetry event, not stored on the session. The "Filming today?" answer and the two camera labels (DTL, face-on) are UI-only; clip angles are determined at import (#032).
- `round.created` is recorded server-side (reliable, carries user id) instead of client-side `trackEvent`.
- Server validates ownership: the course must be the caller's, the tee must belong to that course, override hole numbers must not exceed the tee's hole count; the session date may not be more than one day in the future (timezone slack). Session and overrides are inserted in one atomic batch with a pre-generated id.
- `tee_used` is filled with the tee name for display/history; `entry_method` stays null until shots are entered.
- "Recent courses" = the caller's most recently added courses (no last-played data exists yet). `?courseId=` (from "Use in round") preselects the course and starts at step 2.
- `/rounds/:id` remains a placeholder until #026; creation redirects there.
