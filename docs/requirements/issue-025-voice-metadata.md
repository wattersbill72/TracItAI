# Requirements — Issue 025: Voice Metadata Extraction

**Depends on:** Issues 022, 023

## Scope
The voice pipeline is the combination of #029 (audio + Whisper), #030 (Nova + drafts) and #031 (scoring). This issue adds the review surface:
- `POST /api/clips/[id]/extract-voice-data` re-runs extraction and classification on the stored transcript.
- `GET /api/sessions/[id]/voice-extractions` returns unreviewed drafts grouped by clip.
- `POST /api/sessions/[id]/shots/from-voice` saves a confirmed shot built from a clip (`entry_method = 'voice'`, with `clip_id`, swing thoughts and transcript).
- Review panel on the round page: each draft shows club, distance, lie, result, conditions, swing thoughts and confidence; Save, Edit, Discard; "Save all high-confidence shots" (0.70 or more). Nothing is auto-saved. Shots under 0.70 are flagged.
- `round.shot_entry_voice` is recorded server-side when extraction creates drafts, with the shot count.

## Deviations
- **Runtime:** the spec calls for a Python function for audio extraction. It runs in the Node pipeline with ffmpeg-static (as #029 specifies); one runtime, shared auth and DB code.
- **Synchronous endpoint:** `extract-voice-data` runs inside the request instead of returning 202 with a job id.
- Voice mode is built on top of the same shot store as the form, so SG and the scorecard treat confirmed voice shots identically.
- Tested: parsing, normalisation and confidence logic. Nothing here has run against Whisper, Bedrock, Blob or a database.
