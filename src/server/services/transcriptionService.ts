import { spawn } from 'node:child_process'
import { createWriteStream } from 'node:fs'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import ffmpegPath from 'ffmpeg-static'
import { TranscribeStreamingClient, StartStreamTranscriptionCommand, type Result } from '@aws-sdk/client-transcribe-streaming'
import { env } from '../../lib/env'

export interface TranscriptWord {
  word: string
  start: number
  end: number
}
export interface Transcript {
  text: string
  words: TranscriptWord[]
  /** 0..1, mean per-word confidence from Transcribe. 0 when there is no speech. */
  confidence: number
  durationSeconds: number | null
}

const SAMPLE_RATE = 16000
const BYTES_PER_SECOND = SAMPLE_RATE * 2 // 16-bit mono
const CHUNK_MS = 100
/** Streaming Transcribe is paced in real time, and the function limit is 300 s. */
const MAX_AUDIO_SECONDS = 240

function run(cmd: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'ignore', 'pipe'] })
    let err = ''
    p.stderr.on('data', (d) => (err = (err + d).slice(-2000)))
    p.on('error', reject)
    p.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}: ${err.trim().split('\n').pop()}`))))
  })
}

/** Extracts speech audio (16 kHz mono 16-bit PCM) from a clip URL or file. Returns raw PCM bytes. */
export async function extractAudio(input: string): Promise<Uint8Array> {
  if (!ffmpegPath) throw new Error('ffmpeg binary not available')
  const dir = await mkdtemp(join(tmpdir(), 'clip-'))
  const out = join(dir, 'audio.pcm')
  const args = (src: string) => ['-nostdin', '-y', '-i', src, '-vn', '-f', 's16le', '-acodec', 'pcm_s16le', '-ar', String(SAMPLE_RATE), '-ac', '1', out]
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

/** Maps Transcribe's final results to our transcript shape. Partial results are ignored. */
export function parseTranscribe(results: Result[], durationSeconds: number | null = null): Transcript {
  const words: TranscriptWord[] = []
  const confs: number[] = []
  let text = ''
  for (const r of results) {
    if (r.IsPartial) continue
    for (const it of r.Alternatives?.[0]?.Items ?? []) {
      const content = (it.Content ?? '').trim()
      if (!content) continue
      if (it.Type === 'punctuation') {
        text += content
        continue
      }
      text += (text ? ' ' : '') + content
      words.push({ word: content, start: it.StartTime ?? 0, end: it.EndTime ?? 0 })
      if (typeof it.Confidence === 'number') confs.push(it.Confidence)
    }
  }
  text = text.trim()
  const confidence = !text ? 0 : confs.length ? confs.reduce((a, b) => a + b, 0) / confs.length : 0.5
  return { text, words, confidence: Math.round(Math.min(1, Math.max(0, confidence)) * 1000) / 1000, durationSeconds }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export async function transcribe(pcm: Uint8Array): Promise<Transcript> {
  const seconds = pcm.length / BYTES_PER_SECOND
  if (seconds > MAX_AUDIO_SECONDS) throw new Error(`Audio is longer than the transcription limit (${MAX_AUDIO_SECONDS} s)`)
  if (pcm.length === 0) return parseTranscribe([], 0)
  const client = new TranscribeStreamingClient({
    region: env.AWS_REGION,
    credentials: { accessKeyId: env.AWS_ACCESS_KEY_ID, secretAccessKey: env.AWS_SECRET_ACCESS_KEY },
  })
  const chunk = (BYTES_PER_SECOND * CHUNK_MS) / 1000
  async function* audio() {
    for (let i = 0; i < pcm.length; i += chunk) {
      yield { AudioEvent: { AudioChunk: pcm.subarray(i, i + chunk) } }
      await sleep(CHUNK_MS)
    }
  }
  const res = await client.send(
    new StartStreamTranscriptionCommand({
      LanguageCode: 'en-US',
      MediaEncoding: 'pcm',
      MediaSampleRateHertz: SAMPLE_RATE,
      AudioStream: audio(),
    }),
  )
  const results: Result[] = []
  for await (const ev of res.TranscriptResultStream ?? []) {
    for (const r of ev.TranscriptEvent?.Transcript?.Results ?? []) results.push(r)
  }
  return parseTranscribe(results, Math.round(seconds * 10) / 10)
}
