/**
 * GoPro GPMF telemetry reader. Reads only the MP4 `moov` index and the first few seconds of the `gpmd`
 * metadata track through byte-range reads, so a multi-GB clip is never downloaded.
 * Pure over a `ByteSource`, so it is testable without network.
 */
export interface ByteSource {
  size: number
  read(offset: number, length: number): Promise<Uint8Array>
}

export interface GpmfResult {
  deviceName: string | null
  captureTimestamp: Date | null
  /** Mean of the first 30 gyro samples (rad/s, x/y/z). Angular velocity at rest, not an absolute orientation. */
  gyroRest: number[] | null
  gpsAvailable: boolean
  gpsFirstPoint: { lat: number; lon: number } | null
  /** GPS dilution of precision (lower is better; under about 4 is usable for yardage). Null when the camera did not report it. */
  gpsDop: number | null
  /** GPS fix type: 0 none, 2 = 2D, 3 = 3D. Null when not reported. */
  gpsFix: number | null
}

const MAX_MOOV = 64 * 1024 * 1024
const SAMPLES_TO_READ = 3

const u32 = (b: Uint8Array, o: number) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0
const u64 = (b: Uint8Array, o: number) => u32(b, o) * 2 ** 32 + u32(b, o + 4)
const tag = (b: Uint8Array, o: number) => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3])

interface Box {
  type: string
  payload: number
  end: number
}

function* boxes(b: Uint8Array, start: number, end: number): Generator<Box> {
  let o = start
  while (o + 8 <= end) {
    let size = u32(b, o)
    let header = 8
    if (size === 1) {
      if (o + 16 > end) return
      size = u64(b, o + 8)
      header = 16
    } else if (size === 0) size = end - o
    if (size < header || o + size > end) return
    yield { type: tag(b, o + 4), payload: o + header, end: o + size }
    o += size
  }
}

const child = (b: Uint8Array, p: Box, type: string) => {
  for (const c of boxes(b, p.payload, p.end)) if (c.type === type) return c
  return null
}

/** Locates the `moov` box by walking top-level box headers only. */
async function readMoov(src: ByteSource): Promise<Uint8Array | null> {
  let o = 0
  while (o + 8 <= src.size) {
    const h = await src.read(o, 16)
    let size = u32(h, 0)
    const type = tag(h, 4)
    if (size === 1) size = u64(h, 8)
    else if (size === 0) size = src.size - o
    if (size < 8) return null
    if (type === 'moov') return size > MAX_MOOV ? null : src.read(o, size)
    o += size
  }
  return null
}

interface SampleTable {
  sizes: number[]
  offsets: number[]
}

function gpmdSamples(moov: Uint8Array): SampleTable | null {
  const root: Box = { type: 'root', payload: 0, end: moov.length }
  const moovBox = child(moov, root, 'moov')
  if (!moovBox) return null
  for (const trak of boxes(moov, moovBox.payload, moovBox.end)) {
    if (trak.type !== 'trak') continue
    const mdia = child(moov, trak, 'mdia')
    const hdlr = mdia && child(moov, mdia, 'hdlr')
    if (!mdia || !hdlr || tag(moov, hdlr.payload + 8) !== 'meta') continue
    const minf = child(moov, mdia, 'minf')
    const stbl = minf && child(moov, minf, 'stbl')
    const stsd = stbl && child(moov, stbl, 'stsd')
    if (!stbl || !stsd || tag(moov, stsd.payload + 12) !== 'gpmd') continue

    const stsz = child(moov, stbl, 'stsz')
    const stsc = child(moov, stbl, 'stsc')
    const stco = child(moov, stbl, 'stco') ?? child(moov, stbl, 'co64')
    if (!stsz || !stsc || !stco) return null
    const fixed = u32(moov, stsz.payload + 4)
    const count = u32(moov, stsz.payload + 8)
    const n = Math.min(count, SAMPLES_TO_READ)
    const sizes = Array.from({ length: n }, (_, i) => (fixed ? fixed : u32(moov, stsz.payload + 12 + i * 4)))

    const chunkCount = u32(moov, stco.payload + 4)
    const is64 = stco.type === 'co64'
    const chunkOffset = (i: number) => (is64 ? u64(moov, stco.payload + 8 + i * 8) : u32(moov, stco.payload + 8 + i * 4))
    const runs = u32(moov, stsc.payload + 4)
    const perChunk = (chunk1: number) => {
      let spc = 1
      for (let r = 0; r < runs; r++) {
        const first = u32(moov, stsc.payload + 8 + r * 12)
        if (first <= chunk1) spc = u32(moov, stsc.payload + 8 + r * 12 + 4)
        else break
      }
      return spc
    }
    const offsets: number[] = []
    for (let c = 0; c < chunkCount && offsets.length < n; c++) {
      let off = chunkOffset(c)
      for (let s = 0; s < perChunk(c + 1) && offsets.length < n; s++) {
        offsets.push(off)
        off += sizes[offsets.length - 1] ?? 0
      }
    }
    return offsets.length === n ? { sizes, offsets } : null
  }
  return null
}

const TYPE_SIZE: Record<string, number> = { b: 1, B: 1, s: 2, S: 2, l: 4, L: 4, f: 4, d: 8, c: 1, U: 16 }

interface Collected {
  deviceName: string | null
  gpsu: string | null
  gyro: number[][]
  gps5: number[] | null
  gpsDop: number | null
  gpsFix: number | null
}

function readNumbers(b: Uint8Array, o: number, type: string, count: number): number[] {
  const dv = new DataView(b.buffer, b.byteOffset + o)
  const sz = TYPE_SIZE[type]
  return Array.from({ length: count }, (_, i) => {
    const p = i * sz
    switch (type) {
      case 's': return dv.getInt16(p)
      case 'S': return dv.getUint16(p)
      case 'l': return dv.getInt32(p)
      case 'L': return dv.getUint32(p)
      case 'f': return dv.getFloat32(p)
      case 'b': return dv.getInt8(p)
      default: return b[o + p]
    }
  })
}

function walk(b: Uint8Array, start: number, end: number, out: Collected, scal: number[]) {
  let o = start
  let localScal = scal
  let complexType = '' // GPMF `TYPE` for complex ('?') payloads such as GPS9
  while (o + 8 <= end) {
    const key = tag(b, o)
    const type = String.fromCharCode(b[o + 4])
    const size = b[o + 5]
    const repeat = (b[o + 6] << 8) | b[o + 7]
    const len = size * repeat
    const data = o + 8
    if (data + len > end) return
    if (type === '\0') {
      walk(b, data, data + len, out, [])
    } else if (type === '?') {
      // GPS9 (HERO11 and later): lat, lon, alt, speed2d, speed3d, days, secs as int32, then DOP and fix as uint16 ('lllllllSS').
      if (key === 'GPS9' && complexType === 'lllllllSS' && size === 32 && repeat > 0 && !out.gps5) {
        const dv = new DataView(b.buffer, b.byteOffset + data)
        const sc = (j: number) => localScal[localScal.length === 1 ? 0 : j] || 1
        const row = [0, 1, 2, 3, 4, 5, 6].map((j) => dv.getInt32(j * 4) / sc(j))
        out.gps5 = row
        out.gpsDop = dv.getUint16(28) / sc(7)
        out.gpsFix = dv.getUint16(30) / sc(8)
      }
    } else if (TYPE_SIZE[type]) {
      const elem = TYPE_SIZE[type]
      const perSample = size / elem
      if (key === 'SCAL') localScal = readNumbers(b, data, type, (len / elem) | 0)
      else if (key === 'DVNM' && !out.deviceName) out.deviceName = new TextDecoder().decode(b.subarray(data, data + len)).replace(/\0+$/, '').trim() || null
      else if (key === 'TYPE') complexType = new TextDecoder().decode(b.subarray(data, data + len)).replace(/\0+$/, '')
      else if (key === 'GPSP' && out.gpsDop === null && repeat > 0) out.gpsDop = readNumbers(b, data, type, 1)[0] / 100
      else if (key === 'GPSF' && out.gpsFix === null && repeat > 0) out.gpsFix = readNumbers(b, data, type, 1)[0]
      else if (key === 'GPSU' && !out.gpsu) out.gpsu = new TextDecoder().decode(b.subarray(data, data + 16))
      else if ((key === 'GYRO' || key === 'GPS5') && Number.isInteger(perSample) && perSample > 0) {
        const flat = readNumbers(b, data, type, repeat * perSample)
        const sc = (j: number) => localScal[localScal.length === 1 ? 0 : j] || 1
        const rows = Array.from({ length: repeat }, (_, r) => flat.slice(r * perSample, (r + 1) * perSample).map((v, j) => v / sc(j)))
        if (key === 'GYRO') out.gyro.push(...rows)
        else if (!out.gps5 && rows[0]) out.gps5 = rows[0]
      }
    }
    o = data + ((len + 3) & ~3)
  }
}

/** GPSU is `yymmddhhmmss.sss` in UTC. */
export function parseGpsu(s: string): Date | null {
  const m = /^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})\.(\d{3})/.exec(s)
  if (!m) return null
  const d = new Date(Date.UTC(2000 + +m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6], +m[7]))
  return Number.isNaN(d.getTime()) || +m[2] < 1 || +m[2] > 12 ? null : d
}

export async function extractGpmf(src: ByteSource): Promise<GpmfResult> {
  const empty: GpmfResult = { deviceName: null, captureTimestamp: null, gyroRest: null, gpsAvailable: false, gpsFirstPoint: null, gpsDop: null, gpsFix: null }
  try {
    const moov = await readMoov(src)
    const table = moov && gpmdSamples(moov)
    if (!table) return empty
    const out: Collected = { deviceName: null, gpsu: null, gyro: [], gps5: null, gpsDop: null, gpsFix: null }
    for (let i = 0; i < table.offsets.length; i++) {
      const sample = await src.read(table.offsets[i], table.sizes[i])
      walk(sample, 0, sample.length, out, [])
    }
    const rest = out.gyro.slice(0, 30)
    const gps = out.gps5 && (out.gps5[0] !== 0 || out.gps5[1] !== 0) ? { lat: out.gps5[0], lon: out.gps5[1] } : null
    return {
      deviceName: out.deviceName,
      captureTimestamp: out.gpsu ? parseGpsu(out.gpsu) : null,
      gyroRest: rest.length ? rest[0].map((_, j) => Math.round((rest.reduce((a, r) => a + r[j], 0) / rest.length) * 1e4) / 1e4) : null,
      gpsAvailable: gps !== null,
      gpsFirstPoint: gps,
      gpsDop: gps ? out.gpsDop : null,
      gpsFix: gps ? out.gpsFix : null,
    }
  } catch {
    return empty // corrupt or truncated telemetry never fails the pipeline
  }
}

export type CameraAngle = 'dtl' | 'face_on' | 'unknown'

/** Camera name is the primary angle signal: name the cameras "DTL" and "FO" in GoPro Quik. */
export function classifyAngleFromName(name: string | null): { angle: CameraAngle; confidence: number } {
  if (name) {
    if (/\bdtl\b|down[\s_-]*the[\s_-]*line/i.test(name)) return { angle: 'dtl', confidence: 0.95 }
    if (/\bfo\b|face[\s_-]*on/i.test(name)) return { angle: 'face_on', confidence: 0.95 }
  }
  return { angle: 'unknown', confidence: 0 }
}

/** ByteSource over an HTTPS URL using Range requests. */
export async function urlSource(url: string): Promise<ByteSource> {
  const head = await fetch(url, { headers: { Range: 'bytes=0-0' } })
  const total = Number(/\/(\d+)$/.exec(head.headers.get('content-range') ?? '')?.[1] ?? head.headers.get('content-length'))
  if (!Number.isFinite(total) || total <= 0) throw new Error('Cannot determine clip size')
  await head.arrayBuffer()
  return {
    size: total,
    async read(offset, length) {
      const r = await fetch(url, { headers: { Range: `bytes=${offset}-${offset + length - 1}` } })
      if (r.status !== 206 && r.status !== 200) throw new Error(`Range read failed: ${r.status}`)
      return new Uint8Array(await r.arrayBuffer())
    },
  }
}
