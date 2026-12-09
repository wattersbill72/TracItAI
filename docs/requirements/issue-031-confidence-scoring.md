# Requirements — Issue 031: Confidence Scoring and Clarification Queue

**Depends on:** Issues 028, 030

## Scope
- `src/server/services/confidenceService.ts` (pure, tested): weights gpmf 0.40, gyro 0.20, transcript 0.25, timestamp 0.15; each signal scores 0..1 with a human-readable detail. At least 0.75 auto-matches (`shot_clips` rows for the clip's shots, clip hole and angle set); 0.50 to 0.74 goes to `clarification_queue`; below 0.50 goes there as high priority (`signals.priority`). Queue rows store every signal's score and the suggested angle, hole and shots.
- `src/server/services/pipelineService.ts`: runs GPMF, Whisper, Nova and scoring; per-stage statuses on the clip; resumable; a claim step stops two runs on one clip. `POST /api/clips/[id]/process` (`?stage=`, `?force=1`).
- `POST /api/clarification/[id]/resolve`: sets angle and hole, links the clip's shots, stores the answer. `discard` marks the clip failed with "Discarded by user".
- Learning: resolutions with "learn from this" on build a per-user profile (camera name to angle, resting gyro samples per angle). A learned name scores 0.85; gyro needs at least two resolved clips per angle and is zeroed if it contradicts the name.

## Things to know
- **The weights cap an unaided clip at 0.65.** Camera name (0.40) plus a spoken hole and shot (0.25) cannot reach 0.75. A clip needs a neighbouring clip within 10 minutes (timestamp, 0.15) or a learned gyro profile to auto-match. The first clip of every round, and any clip without a hole already settled nearby, goes to review. I kept the specified weights; if that queue is too noisy, lower `AUTO_MATCH` or redistribute weight from signals with no data.
- Gyro starts at zero (see #028): it only contributes after the user has resolved clips.
- "Camera naming patterns stored per user to calibrate weights" is implemented as the learned name map above; weights themselves are not tuned per user.
- A clip with no GPMF, no speech or no neighbours is handled (score 0 for those signals, so it goes to review).
