# Requirements — Issue 027: Blob Upload + Clip Records

**Depends on:** Issue 022

## Scope
- `POST /api/clips/upload-url`: the Vercel Blob client-upload handshake (`handleUpload`). The browser calls `upload(path, file, { handleUploadUrl, multipart: true, clientPayload, headers })`; the route authenticates, validates, and returns a scoped token. Video goes browser to Blob; no function touches the bytes.
- `POST /api/clips/confirm`: re-validates the blob server-side (path owned by the caller and clip, host is Blob, size <= 4 GB, content type `video/mp4`, `ftyp` magic bytes) then inserts the `clips` row (`processing_status = 'pending'`). Idempotent on `clipId`. Invalid blobs are deleted.
- `GET /api/clips/[id]/status`: clip + per-stage statuses.
- `src/server/services/clipService.ts`; migration `0004_clip_pipeline.sql` (per-stage statuses, transcript words, gyro, `clips.hole_number`, and shot columns for voice drafts: `clip_id`, `confidence`, `conditions`, `swing_thoughts`, `user_confirmed`).

## Deviations from the spec
- **Handshake shape:** the spec's `{ uploadUrl, blobUrl, clipId }` response is Vercel Blob's `handleUpload` protocol instead (`{ type, clientToken }`). The client generates the `clipId` and puts it in the pathname `clips/<userId>/<clipId>/<name>.mp4`; the server rejects any path outside the caller's prefix. `confirm` therefore takes `sessionId` and `filename` as well.
- **Enqueue:** there is no queue. `confirm` only registers the clip; the client then calls `POST /api/clips/[id]/process` (see #029-#031), which runs the stages and is safe to retry.
- **Visibility:** blobs are `public` with a random suffix (unguessable URLs). Private blobs would need an authenticated proxy for playback; revisit before sharing features exist.
- The `blob.upload-completed` callback is acknowledged without auth and ignored (all DB work is in `confirm`).
- Not exercised against a real Blob store.
