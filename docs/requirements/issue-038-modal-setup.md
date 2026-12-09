# Requirements — Issue 038: Modal Setup and Job Dispatch

**Depends on:** Issue 027

## Scope
- `modal_app/process_clip.py`: Modal app `tracitai-cv` (4 CPU, 8 GB, 600 s timeout, one retry). `process_shot_clip` downloads the clip, runs pose (#039) and, for DTL clips, ball tracking (#040), then POSTs the result to the callback. A `dispatch` web endpoint (Modal proxy auth) spawns it and returns the job id.
- `POST /api/cv/dispatch` (withAuth): resolves the shot clip through its shot and clip (both must belong to the caller), requires a known angle, calls Modal with `Modal-Key` / `Modal-Secret` headers, stores `cv_job_id`, sets status `queued`. A job already queued or processing returns the existing job. Failures set status `failed` with a message.
- `POST /api/cv/callback`: constant-time bearer check against `MODAL_CALLBACK_SECRET`; user JWTs do not pass. Zod-validated body.
- `GET /api/cv/status/[shotClipId]`; the shot page polls it every 10 s.
- Telemetry: `cv.job_dispatched`, `cv.job_completed`, `cv.job_failed` (server-side).
- Migration `0005_cv_jobs.sql`: `shot_clips.cv_job_id`, `cv_error`, `cv_completed_at`; `shots.notes` (for #036).

## Deviations
- **New env var `MODAL_DISPATCH_URL`** (optional): the deployed `dispatch` URL. Without it dispatch returns 503 `CV_NOT_CONFIGURED`. The spec has no way for Vercel to reach Modal without the Modal Python SDK, so Vercel calls a Modal HTTPS endpoint; `MODAL_TOKEN_ID` / `MODAL_TOKEN_SECRET` are used as that endpoint's proxy-auth token.
- **Not deployed or run.** The Python depends on mediapipe, ultralytics and a GPU-less image build I cannot execute here. Only the pure math has tests.
- A stuck `processing` job is never timed out server-side; the UI offers retry once the job reports failure.
