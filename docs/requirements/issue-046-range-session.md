# Requirements — Issue 046: Range Session

**Depends on:** Issues 025, 032

## Scope
- `POST /api/sessions` accepts `type: 'range'` with `sessionDate`, `intention`, `camerasConfigured`. Migration `0007_practice_sessions.sql` adds `sessions.intention` and `sessions.deleted_at`, and `shots.drill` and `shots.shot_type`.
- `/range` (list and create), `/range/:id` (session view, shots grouped by club, entry form: club, drill, swing thought; no hole number).
- `GET/POST/DELETE /api/sessions/[id]/practice-shots`; `GET /api/sessions/[id]` returns a practice shape for non-round sessions.
- No SG: practice shots never go through the SG engine.
- Voice and clips: clips attach to a range session like a round. Nova gets a "no holes" prompt line; the clip is never queued for hole review (there is nothing to assign), camera angle is still classified; voice drafts are reviewed with Keep / Discard on the session page and confirm without a hole.
- `session.range_created` is recorded server-side (same pipeline as `round.created`); a second client-side `trackEvent` would double-count it.

## Decisions
- Practice shots are numbered in entry order per session.
- Shot page works for practice shots (previous/next across the session).
- The voice-draft editor on practice sessions is keep-or-discard only; edit a kept shot from its shot page.

## Acceptance
- [x] All of the above; camera angle classification unchanged; no SG.
- Not verified: the voice and clip path on a range session has not run against Whisper, Bedrock or real clips.
