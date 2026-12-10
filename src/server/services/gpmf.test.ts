import assert from 'node:assert/strict'
import { test } from 'node:test'
import { classifyAngleFromName, extractGpmf, parseGpsu, type ByteSource } from './gpmf'

const cat = (...p: Uint8Array[]) => Uint8Array.from(p.flatMap((x) => [...x]))
const be32 = (n: number) => Uint8Array.of((n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255)
const str = (s: string) => Uint8Array.from([...s].map((c) => c.charCodeAt(0)))
const box = (type: string, ...payload: Uint8Array[]) => { const p = cat(...payload); return cat(be32(8 + p.length), str(type), p) }
const pad4 = (b: Uint8Array) => cat(b, new Uint8Array((4 - (b.length % 4)) % 4))
const klv = (key: string, type: string, size: number, repeat: number, data: Uint8Array) =>
  cat(str(key), str(type), Uint8Array.of(size), Uint8Array.of(repeat >> 8, repeat & 255), pad4(data))
const s16 = (...v: number[]) => cat(...v.map((x) => Uint8Array.of((x >> 8) & 255, x & 255)))
const s32 = (...v: number[]) => cat(...v.map((x) => be32(x >>> 0)))

function gpmfSample(name: string, gps9 = false) {
  const nm = str(name)
  const gyro = klv('GYRO', 's', 6, 2, s16(100, 0, -100, 300, 0, 100))
  // STRM size field: nested payload length must be size*repeat; encode as size=1, repeat=len
  const inner = cat(klv('SCAL', 's', 2, 1, s16(100)), gyro)
  const strmFixed = cat(str('STRM'), str('\0'), Uint8Array.of(1), Uint8Array.of(inner.length >> 8, inner.length & 255), pad4(inner))
  const gpsInner = cat(klv('SCAL', 'l', 4, 5, s32(10000000, 10000000, 1000, 1000, 100)), klv('GPS5', 'l', 20, 1, s32(400000000, -1050000000, 0, 0, 0)), klv('GPSU', 'U', 16, 1, str('260525101530.250')), klv('GPSP', 'S', 2, 1, Uint8Array.of(1, 244)), klv('GPSF', 'L', 4, 1, s32(3)))
  const gps9Inner = cat(
    klv('SCAL', 'l', 4, 9, s32(10000000, 10000000, 1000, 1000, 100, 1, 1000, 100, 1)),
    klv('TYPE', 'c', 9, 1, str('lllllllSS')),
    klv('GPS9', '?', 32, 1, cat(s32(400000000, -1050000000, 0, 0, 0, 0, 0), Uint8Array.of(1, 94, 0, 3))), // DOP 350 -> 3.5, fix 3
    klv('GPSU', 'U', 16, 1, str('260525101530.250')),
  )
  const chosen = gps9 ? gps9Inner : gpsInner
  const gpsStrm = cat(str('STRM'), str('\0'), Uint8Array.of(1), Uint8Array.of(chosen.length >> 8, chosen.length & 255), pad4(chosen))
  const dev = cat(klv('DVNM', 'c', nm.length, 1, nm), strmFixed, gpsStrm)
  return cat(str('DEVC'), str('\0'), Uint8Array.of(1), Uint8Array.of(dev.length >> 8, dev.length & 255), pad4(dev))
}

function buildMp4(name: string, moovFirst: boolean, gps9 = false) {
  const ftyp = box('ftyp', str('mp42'), be32(0), str('mp42'))
  const sample = gpmfSample(name, gps9)
  const mdat = box('mdat', new Uint8Array(100), sample)
  const mkMoov = (sampleOffset: number) =>
    box('moov', box('trak', box('mdia', box('hdlr', be32(0), be32(0), str('meta'), new Uint8Array(12)), box('minf', box('stbl',
      box('stsd', be32(0), be32(1), box('gpmd', new Uint8Array(8))),
      box('stsz', be32(0), be32(0), be32(1), be32(sample.length)),
      box('stsc', be32(0), be32(1), be32(1), be32(1), be32(1)),
      box('stco', be32(0), be32(1), be32(sampleOffset)))))))
  const moovLen = mkMoov(0).length
  const sampleOffsetIn = (base: number) => base + 8 + 100
  if (moovFirst) { const off = sampleOffsetIn(ftyp.length + moovLen); return cat(ftyp, mkMoov(off), mdat) }
  return cat(ftyp, mdat, mkMoov(sampleOffsetIn(ftyp.length)))
}

const source = (b: Uint8Array): ByteSource => ({ size: b.length, read: async (o, l) => b.slice(o, o + l) })

for (const moovFirst of [false, true]) {
  test(`extracts device name, timestamp, gyro and GPS (moov ${moovFirst ? 'first' : 'last'})`, async () => {
    const r = await extractGpmf(source(buildMp4('DTL', moovFirst)))
    assert.equal(r.deviceName, 'DTL')
    assert.equal(r.captureTimestamp?.toISOString(), '2026-05-25T10:15:30.250Z')
    assert.deepEqual(r.gyroRest, [2, 0, 0]) // mean of (1,0,-1) and (3,0,1)
    assert.equal(r.gpsAvailable, true)
    assert.deepEqual(r.gpsFirstPoint, { lat: 40, lon: -105 })
    assert.equal(r.gpsDop, 5) // GPSP 500 / 100
    assert.equal(r.gpsFix, 3)
  })
}

test('no GPMF track, garbage and truncated input return an empty result without throwing', async () => {
  const empty = { deviceName: null, captureTimestamp: null, gyroRest: null, gpsAvailable: false, gpsFirstPoint: null, gpsDop: null, gpsFix: null }
  assert.deepEqual(await extractGpmf(source(box('ftyp', str('mp42'), be32(0)))), empty)
  assert.deepEqual(await extractGpmf(source(new Uint8Array(50).fill(7))), empty)
  const full = buildMp4('FO', false)
  assert.deepEqual(await extractGpmf(source(full.slice(0, full.length - 40))), empty)
})

test('angle from camera name', () => {
  assert.deepEqual(classifyAngleFromName('DTL'), { angle: 'dtl', confidence: 0.95 })
  assert.deepEqual(classifyAngleFromName('Down the line cam'), { angle: 'dtl', confidence: 0.95 })
  assert.deepEqual(classifyAngleFromName('FO'), { angle: 'face_on', confidence: 0.95 })
  assert.deepEqual(classifyAngleFromName('Face-On'), { angle: 'face_on', confidence: 0.95 })
  assert.deepEqual(classifyAngleFromName('HERO11 Black'), { angle: 'unknown', confidence: 0 })
  assert.deepEqual(classifyAngleFromName(null), { angle: 'unknown', confidence: 0 })
})

test('GPSU parsing rejects junk', () => {
  assert.equal(parseGpsu('260525101530.250')?.getUTCFullYear(), 2026)
  assert.equal(parseGpsu('garbage'), null)
  assert.equal(parseGpsu('261325101530.250'), null)
})

test('reads GPS9 (HERO11 and later) position, precision and fix', async () => {
  const r = await extractGpmf(source(buildMp4('DTL', true, true)))
  assert.deepEqual(r.gpsFirstPoint, { lat: 40, lon: -105 })
  assert.equal(r.gpsDop, 3.5)
  assert.equal(r.gpsFix, 3)
})
