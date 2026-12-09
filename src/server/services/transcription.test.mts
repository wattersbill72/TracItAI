import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import ffmpegPath from 'ffmpeg-static'
import './testEnv'

const { extractAudio, parseWhisper } = await import('./transcriptionService')

test('parseWhisper: words, confidence from log-probs, empty speech', () => {
  const t = parseWhisper({ text: ' Hole seven six iron ', duration: 4, words: [{ word: ' Hole', start: 0, end: 0.3 }], segments: [{ avg_logprob: -0.1 }, { avg_logprob: -0.3 }] })
  assert.equal(t.text, 'Hole seven six iron')
  assert.deepEqual(t.words, [{ word: 'Hole', start: 0, end: 0.3 }])
  assert.ok(t.confidence > 0.79 && t.confidence < 0.83) // exp(-0.2)
  assert.deepEqual(parseWhisper({ text: '' }), { text: '', words: [], confidence: 0, durationSeconds: null })
  assert.equal(parseWhisper({ text: 'hi' }).confidence, 0.5)
})

test('extractAudio: ffmpeg reads an MP4 over HTTP and returns an MP3', { skip: !ffmpegPath }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'tt-'))
  const mp4 = join(dir, 'in.mp4')
  const gen = spawnSync(ffmpegPath as string, ['-y', '-f', 'lavfi', '-i', 'testsrc=duration=2:size=64x64:rate=10', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2', '-shortest', '-pix_fmt', 'yuv420p', mp4])
  assert.equal(gen.status, 0)
  const bytes = readFileSync(mp4)
  const server = createServer((_, res) => { res.writeHead(200, { 'Content-Type': 'video/mp4', 'Content-Length': bytes.length }); res.end(bytes) })
  await new Promise<void>((r) => server.listen(0, r))
  try {
    const port = (server.address() as { port: number }).port
    const mp3 = await extractAudio(`http://127.0.0.1:${port}/in.mp4`)
    assert.ok(mp3.length > 1000)
    assert.ok((mp3[0] === 0x49 && mp3[1] === 0x44 && mp3[2] === 0x33) || (mp3[0] === 0xff && (mp3[1] & 0xe0) === 0xe0)) // ID3 or MPEG frame sync
  } finally {
    server.close()
  }
})
