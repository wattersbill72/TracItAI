import { spawn } from 'node:child_process'
import { createWriteStream } from 'node:fs'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import ffmpegPath from 'ffmpeg-static'
import { env } from '../../lib/env'

export interface TranscriptWord {
  word: string
  start: number
  end: number
}
export interface Transcript {
  text: string
  words: TranscriptWord[]
  /** 0..1, from Whisper's mean segment log-probability. 0 when there is no speech. */
  confidence: number
  durationSeconds: number | null
}

const WHISPER_PROMPT =
  'Golf round commentary. Hole numbers, club names like driver, six iron, pitching wedge, putter. Distances in yards.'
const WHISPER_MAX_BYTES = 24 * 1024 * 1024

function run(cmd: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'ignore', 'pipe'] })
    let err = ''
    p.stderr.on('data', (d) => (err = (err + d).slice(-2000)))
    p.on('error', reject)
    p.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}: ${err.trim().split('\n').pop()}`))))
  })
}

/** Extracts speech-grade audio (mono MP3, 64 kbps) from a clip URL or file. Returns MP3 bytes. */
export async function extractAudio(input: string): Promise<Uint8Array> {
  if (!ffmpegPath) throw new Error('ffmpeg binary not available')
  const dir = await mkdtemp(join(tmpdir(), 'clip-'))
  const out = join(dir, 'audio.mp3')
  const args = (src: string) => ['-nostdin', '-y', '-i', src, '-vn', '-acodec', 'libmp3lame', '-ab', '64k', '-ar', '22050', '-ac', '1', out]
  try {
    try {
      await run(ffmpegPath, args(input))
    } catch (first) {
      if (!/^https?:/.test(input)) throw first
      // Some ffmpeg builds cannot read HTTPS; download to disk and retry.
      const local = join(dir, 'clip.mp4')
      const res = await fetch(input)
      if (!res.ok || !res.body) throw first
      await pipeline(Readable.fromWeb(res.body as never), createWriteStream(local))
      await run(ffmpegPath, args(local))
    }
    return new Uint8Array(await readFile(out))
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

interface WhisperVerbose {
  text?: string
  duration?: number
  words?: { word: string; start: number; end: number }[]
  segments?: { avg_logprob?: number; no_speech_prob?: number }[]
}

/** Maps Whisper's verbose_json to our transcript shape. */
export function parseWhisper(json: WhisperVerbose): Transcript {
  const text = (json.text ?? '').trim()
  const words = (json.words ?? []).map((w) => ({ word: w.word.trim(), start: w.start, end: w.end }))
  const lp = (json.segments ?? []).map((s) => s.avg_logprob).filter((v): v is number => typeof v === 'number')
  const confidence = !text ? 0 : lp.length ? Math.min(1, Math.max(0, Math.exp(lp.reduce((a, b) => a + b, 0) / lp.length))) : 0.5
  return { text, words, confidence: Math.round(confidence * 1000) / 1000, durationSeconds: json.duration ?? null }
}

export async function transcribe(mp3: Uint8Array): Promise<Transcript> {
  if (mp3.length > WHISPER_MAX_BYTES) throw new Error('Audio is longer than the transcription limit (25 MB)')
  const form = new FormData()
  form.append('file', new Blob([mp3 as unknown as BlobPart], { type: 'audio/mpeg' }), 'audio.mp3')
  form.append('model', 'whisper-1')
  form.append('response_format', 'verbose_json')
  form.append('timestamp_granularities[]', 'word')
  form.append('timestamp_granularities[]', 'segment')
  form.append('language', 'en')
  form.append('prompt', WHISPER_PROMPT)
  const res = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.OPENAI_API_KEY}` },
    body: form,
  })
  if (!res.ok) throw new Error(`Whisper request failed (${res.status})`)
  return parseWhisper((await res.json()) as WhisperVerbose)
}
