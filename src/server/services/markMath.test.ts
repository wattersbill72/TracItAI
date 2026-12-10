import assert from 'node:assert/strict'
import { test } from 'node:test'
import { effectiveMarks, type PooledPoint } from './markMath'

const pt = (userId: string, o: Partial<PooledPoint> = {}): PooledPoint => ({ userId, holeNumber: 1, kind: 'green', teeName: '', lat: 46.2, lon: -119.1, ...o })

test('shared position appears only when two users agree', () => {
  assert.equal(effectiveMarks([], [pt('a')]).length, 0)
  const out = effectiveMarks([], [pt('a'), pt('b', { lat: 46.20002 })])
  assert.equal(out.length, 1)
  assert.deepEqual([out[0].source, out[0].users], ['shared', 2])
})

test('own mark overrides shared for the same spot; tee marks match tee names case-insensitively', () => {
  const own = [{ holeNumber: 1, kind: 'green' as const, teeName: '', lat: 46.3, lon: -119.2, accuracyM: 5 }]
  const out = effectiveMarks(own, [pt('a'), pt('b')])
  assert.equal(out.length, 1)
  assert.deepEqual([out[0].source, out[0].lat], ['own', 46.3])
  const tees = effectiveMarks([], [pt('a', { kind: 'tee', teeName: 'Blue' }), pt('b', { kind: 'tee', teeName: 'blue ' })])
  assert.equal(tees.length, 1)
})
