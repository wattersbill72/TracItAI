# Requirements — Issue 029: Whisper Transcription

**Depends on:** Issue 028

## Scope
`src/server/services/transcriptionService.ts`: `extractAudio` (ffmpeg-static, mono MP3 at 64 kbps / 22 kHz, reads the clip straight from its Blob URL and falls back to a temp-file download if this ffmpeg build cannot read HTTPS), `transcribe` (OpenAI `whisper-1`, `verbose_json`, word timestamps, English, the golf prompt from the spec) and `parseWhisper`. Results land on `clips.transcript`, `transcript_confidence`, `transcript_words`, `duration_seconds`, `transcript_status`. Silence stores an empty transcript and is not an error. Endpoint `POST /api/clips/[id]/transcribe` re-runs transcription and the stages after it. `vercel.json` sets `maxDuration: 300` and bundles the ffmpeg binary for the pipeline functions.

## Deviations
- **No temporary Blob audio file.** The spec stages the MP3 at `/tmp-audio/[clipId].mp3` and deletes it afterwards. The MP3 goes from ffmpeg's temp directory straight to Whisper and the directory is removed, so nothing needs cleanup in Blob.
- **Synchronous, not 202.** The endpoint runs the stage inside the request (up to 300 s) and returns the clip. There is no job queue. Triggering is client-side after upload; see #027.
- **Confidence** is `exp(mean avg_logprob)` of Whisper's segments, clamped to 0..1.
- **Limits:** ffmpeg reads the whole file for the audio track (MP4 audio is interleaved), so a 4 GB clip is a long run; the 25 MB Whisper cap fails clips with more than about 50 minutes of audio with a clear error.
- **Tested:** ffmpeg extraction against a generated MP4 served over local HTTP, and the Whisper response mapping. The Whisper call itself has not run (no API key here).

## Change: Amazon Transcribe replaces Whisper
- Transcription uses Amazon Transcribe **streaming** (`@aws-sdk/client-transcribe-streaming`), not OpenAI Whisper. Streaming takes audio directly, so no S3 bucket is needed (v1 has no S3 code).
- `extractAudio` now outputs 16 kHz mono 16-bit PCM; audio is sent in 100 ms chunks paced in real time. Clips over 240 s are rejected (function limit 300 s).
- Word timestamps and per-word confidence come from Transcribe; `clips.transcript_confidence` is the mean word confidence.
- `OPENAI_API_KEY` removed. IAM needs `transcribe:StartStreamTranscription` on the existing AWS key.
- Unverified against the live service: real-time pacing, accuracy on golf vocabulary (no custom vocabulary yet).
