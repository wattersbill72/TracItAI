# Requirements — Issue 030: Nova Shot Extraction

**Depends on:** Issues 025, 029

## Scope
- `src/server/services/novaService.ts`: the Issue 025 prompt verbatim (template fields filled), Bedrock `Converse` on `BEDROCK_MODEL_LITE`, and a strict parser: fenced or chatty replies are handled, club words normalise to the app's club codes ("six iron" to 6i), lies and results map onto the enums, out-of-range numbers become null, shots with no usable content are dropped.
- Draft shots are rows in `shots` with `entry_method = 'voice'`, `user_confirmed = NULL`, `clip_id`, `confidence`, `conditions`, `swing_thoughts` and the clip transcript. Drafts are excluded from scorecards, SG and hole shot lists until confirmed (`notDraft` in `shotService`). Re-running extraction replaces only unreviewed drafts.
- `GET /api/sessions/[id]/draft-shots`; `POST /api/shots/[id]/confirm` (`confirm` with optional edits, or `discard`).

## Decisions
- A confirmed draft needs a hole and a shot number. If a form-entered shot already sits there, the API returns 409 `SHOT_CONFLICT` with the existing shot; the user can resend with `overwrite: true` (form wins by default, per the architecture doc).
- `saveHoleShots` now marks every shot it writes `user_confirmed = true`, so an explicit save is never mistaken for a draft.
- `transcript` stored on each draft is the whole clip transcript, because Nova does not return per-shot spans.
- Tested: prompt, normalisation and parsing. Not run against Bedrock (no AWS access here).
