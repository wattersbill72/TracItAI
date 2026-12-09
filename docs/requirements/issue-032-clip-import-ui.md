# Requirements — Issue 032: Clip Import UI

**Depends on:** Issues 027, 031

## Scope
`/import` inside AppShell, linked from the round page (`/import?round=<id>`).
- Round selector (new `GET /api/sessions` lists your rounds, newest first).
- Upload tab: drop zone on tablet and desktop (hidden on phones), a "Choose video files" button everywhere, client-side MP4 and 4 GB checks, up to three concurrent uploads with per-file percent, then per-clip stage labels from the server (waiting, reading metadata, transcribing, classifying, done, needs review, failed), and Retry for failed or unprocessed clips.
- Needs review tab with count badge: per-clip card with confidence bar, the reasons behind the score, angle and hole buttons pre-set to the suggestion, "Learn from this", Confirm, Skip, Discard clip; "Accept all suggestions" and "Reject all" (with a confirm prompt).
- Matched tab: filename, hole, angle, shots matched, confidence; rows open the round.
- Model accuracy tab: how often the suggested angle and hole matched your answer, and how many clips that is based on.
- `GET /api/sessions/[id]/clip-import-status`; `POST /api/clarification/[id]/resolve` (see #031).

## Deviations and limits
- **"Processing continues in the background":** the server finishes a run it has started even if you leave. But the client starts processing after upload, so closing the tab before the upload finishes leaves clips in "Waiting to process"; come back to `/import` and press Process (nothing is lost). There is no job queue.
- **Accuracy trend** over rounds is not shown (only overall rates); the spec's "round count" is the number of clips resolved.
- **Hole from a matched clip** links to the round page, not a hole page, because no hole view exists (#026).
- Statuses poll every 3 seconds while anything is processing.
- Not exercised against real uploads or in a browser.
