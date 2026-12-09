import assert from 'node:assert/strict'
import { test } from 'node:test'
import { arcColor, arcPath, usableArc } from './arc'

const pts = [0, 1, 2, 3].map((i) => ({ x: i / 3, y: 0.8 - 0.1 * i, confidence: 0.9 }))

test('arc path starts at the first point and has one bezier per segment', () => {
  const d = arcPath(pts)
  assert.ok(d.startsWith('M 0 0.8'))
  assert.equal((d.match(/ C /g) ?? []).length, 3)
  assert.equal(arcPath([pts[0]]), '')
})
test('low confidence points are dropped; colour follows mean confidence', () => {
  assert.equal(usableArc([...pts, { x: 1, y: 1, confidence: 0.1 }]).length, 4)
  assert.deepEqual(usableArc(null), [])
  assert.equal(arcColor(pts), '#22c55e')
  assert.equal(arcColor(pts.map((p) => ({ ...p, confidence: 0.35 }))), '#f59e0b')
})
