import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gpsStartDistance, type ClipGps, type ShotForGps } from './autoDistance'

const green = { lat: 46.2, lon: -119.1 }
const north = (yards: number) => ({ lat: green.lat + (yards * 0.9144) / 111_195, lon: green.lon })
const clip = (yards: number, o: Partial<ClipGps> = {}): ClipGps => ({ ...north(yards), dop: 2, fix: 3, ...o })
const shot = (o: Partial<ShotForGps> = {}): ShotForGps => ({ lie: 'fairway', distanceYards: null, distanceSource: null, ...o })

test('fills an empty distance from clip GPS', () => {
  assert.equal(gpsStartDistance(clip(150), green, shot()), 150)
})

test('never replaces an entered distance, but refreshes a GPS one', () => {
  assert.equal(gpsStartDistance(clip(150), green, shot({ distanceYards: 140 })), null)
  assert.equal(gpsStartDistance(clip(150), green, shot({ distanceYards: 140, distanceSource: 'gps' })), 150)
})

test('rejects poor or missing GPS and missing green', () => {
  assert.equal(gpsStartDistance(clip(150, { dop: 6 }), green, shot()), null)
  assert.equal(gpsStartDistance(clip(150, { dop: null }), green, shot()), null)
  assert.equal(gpsStartDistance(clip(150, { fix: 0 }), green, shot()), null)
  assert.equal(gpsStartDistance(clip(150), null, shot()), null)
  assert.equal(gpsStartDistance(null, green, shot()), null)
})

test('skips tee shots, putts, short game and implausible distances', () => {
  assert.equal(gpsStartDistance(clip(150), green, shot({ lie: 'tee' })), null)
  assert.equal(gpsStartDistance(clip(150), green, shot({ lie: 'green' })), null)
  assert.equal(gpsStartDistance(clip(25), green, shot({ lie: 'rough' })), null)
  assert.equal(gpsStartDistance(clip(900), green, shot()), null)
  assert.equal(gpsStartDistance(clip(150), green, shot({ lie: null })), null)
})
