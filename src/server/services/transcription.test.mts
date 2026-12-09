import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import ffmpegPath from 'ffmpeg-static'
import './testEnv'

const { extractAudio, parseTranscribe } = await import('./transcriptionService')

test('parseTranscribe: words, confidence, punctuation, partials, empty speech', () => {
  const t = parseTranscribe(
    [
      { IsPartial: true, Alternatives: [{ Items: [{ Content: 'ignored', Type: 'pronunciation' }] }] },
      {
        IsPartial: false,
        Alternatives: [
          {
            Items: [
              { Content: 'Hole', Type: 'pronunciation', StartTime: 0, EndTime: 0.3, Confidence: 0.9 },
              { Content: 'seven', Type: 'pronunciation', StartTime: 0.3, EndTime: 0.7, Confidence: 0.7 },
              { Content: '.', Type: 'punctuation' },
            ],
          },
        ],
      },
    ],
    4,
  )
  assert.equal(t.text, 'Hole seven.')
  assert.deepEqual(t.words, [{ word: 'Hole', start: 0, end: 0.3 }, { word: 'seven', start: 0.3, end: 0.7 }])
  assert.equal(t.confidence, 0.8)
  assert.equal(t.durationSeconds, 4)
  assert.deepEqual(parseTranscribe([]), { text: '', words: [], confidence: 0, durationSeconds: null })
})

test('extractAudio: ffmpeg reads an MP4 over HTTP and returns 16 kHz mono PCM', { skip: !ffmpegPath }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'tt-'))
  const mp4 = join(dir, 'in.mp4')
  const gen = spawnSync(ffmpegPath as string, ['-y', '-f', 'lavfi', '-i', 'testsrc=duration=2:size=64x64:rate=10', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2', '-shortest', '-pix_fmt', 'yuv420p', mp4])
  assert.equal(gen.status, 0)
  const bytes = readFileSync(mp4)
  const server = createServer((_, res) => { res.writeHead(200, { 'Content-Type': 'video/mp4', 'Content-Length': bytes.length }); res.end(bytes) })
  await new Promise<void>((r) => server.listen(0, r))
  try {
    const port = (server.address() as { port: number }).port
    const pcm = await extractAudio(`http://127.0.0.1:${port}/in.mp4`)
    assert.ok(pcm.length > 50000 && pcm.length < 70000) // ~2 s at 32,000 bytes/s
  } finally {
    server.close()
  }
})
