import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildLearnedProfile, scoreClipAssignment, type ClassificationSignals } from './confidenceService'

const day = new Date('2026-05-25T00:00:00Z')
const base: ClassificationSignals = { gpmfDeviceName: null, gyroOrientation: null, transcriptHole: null, transcriptShotNum: null, captureTimestamp: null, sessionDate: day }
const at = (iso: string) => new Date(iso)

test('camera name + spoken hole and shot + nearby clip auto-matches', () => {
  const r = scoreClipAssignment({ ...base, gpmfDeviceName: 'DTL', transcriptHole: 7, transcriptShotNum: 1, captureTimestamp: at('2026-05-25T10:20:00Z'), neighbors: [{ timestamp: at('2026-05-25T10:15:00Z'), hole: 7 }] })
  assert.equal(r.action, 'auto_match')
  assert.equal(r.overallScore, 0.8) // 0.40 + 0.25 + 0.15
  assert.equal(r.angleClassification, 'dtl')
  assert.equal(r.angleConfidence, 0.95)
  assert.equal(r.holeAssignment, 7)
})

test('first clip with name + spoken hole only reaches 0.65 and needs review', () => {
  const r = scoreClipAssignment({ ...base, gpmfDeviceName: 'FO', transcriptHole: 3, transcriptShotNum: 2 })
  assert.equal(r.overallScore, 0.65)
  assert.equal(r.action, 'clarification_needed')
})

test('no signals is high priority', () => {
  const r = scoreClipAssignment(base)
  assert.equal(r.overallScore, 0)
  assert.equal(r.action, 'high_priority_review')
  assert.equal(r.angleClassification, 'unknown')
  assert.equal(r.signals.length, 4)
})

test('thresholds sit at exactly 0.75 and 0.50', () => {
  const only = (n: ClassificationSignals) => scoreClipAssignment(n).action
  assert.equal(only({ ...base, gpmfDeviceName: 'DTL', transcriptHole: 1 }), 'clarification_needed') // 0.40 + 0.15 = 0.55
  assert.equal(only({ ...base, transcriptHole: 1, transcriptShotNum: 1 }), 'high_priority_review') // 0.25
})

test('learned camera names raise an unnamed camera to 0.85 of the name signal', () => {
  const learned = buildLearnedProfile([{ signals: { gpmfDeviceName: 'HERO11 Black' }, resolution: { cameraAngle: 'face_on' } }])
  const r = scoreClipAssignment({ ...base, gpmfDeviceName: 'hero11 black', learned })
  assert.equal(r.angleClassification, 'face_on')
  assert.equal(r.signals[0].score, 0.85)
  assert.equal(r.angleConfidence, 0.85)
})

test('the newest resolution wins, discards are ignored', () => {
  const p = buildLearnedProfile([
    { signals: { gpmfDeviceName: 'Cam A' }, resolution: { cameraAngle: 'dtl' } },
    { signals: { gpmfDeviceName: 'Cam A' }, resolution: { cameraAngle: 'face_on' } },
    { signals: { gpmfDeviceName: 'Cam B' }, resolution: { cameraAngle: 'discard' } },
  ])
  assert.equal(p.deviceAngles['cam a'], 'dtl')
  assert.equal(p.deviceAngles['cam b'], undefined)
})

test('gyro needs two samples per angle, and contradicting the name zeroes it', () => {
  const learned = buildLearnedProfile([
    { signals: { gyroOrientation: [0.5, 0, 0] }, resolution: { cameraAngle: 'dtl' } },
    { signals: { gyroOrientation: [0.51, 0, 0] }, resolution: { cameraAngle: 'dtl' } },
    { signals: { gyroOrientation: [-0.5, 0, 0] }, resolution: { cameraAngle: 'face_on' } },
  ])
  assert.equal(scoreClipAssignment({ ...base, gyroOrientation: [0.5, 0, 0], learned }).signals[1].score, 0.95) // only dtl has 2 samples; distance 0.005
  assert.equal(scoreClipAssignment({ ...base, gpmfDeviceName: 'FO', gyroOrientation: [0.5, 0, 0], learned }).signals[1].score, 0)
  assert.equal(scoreClipAssignment({ ...base, gyroOrientation: [0.5, 0, 0] }).signals[1].score, 0)
})

test('timestamp: decays with distance, ignores a wrong-day clock, fills the hole when no transcript', () => {
  const neighbors = [{ timestamp: at('2026-05-25T10:00:00Z'), hole: 4 }]
  const near = scoreClipAssignment({ ...base, captureTimestamp: at('2026-05-25T10:05:00Z'), neighbors })
  assert.equal(near.signals[3].score, 1)
  assert.equal(near.holeAssignment, 4)
  const far = scoreClipAssignment({ ...base, captureTimestamp: at('2026-05-25T11:30:00Z'), neighbors })
  assert.equal(far.signals[3].score, 0)
  assert.equal(far.holeAssignment, null)
  const wrongDay = scoreClipAssignment({ ...base, captureTimestamp: at('2024-01-01T10:00:00Z'), neighbors })
  assert.equal(wrongDay.signals[3].score, 0)
})

test('low transcript confidence scales the transcript signal', () => {
  const r = scoreClipAssignment({ ...base, transcriptHole: 2, transcriptShotNum: 1, transcriptConfidence: 0.5 })
  assert.equal(r.signals[2].score, 0.5)
})
