import assert from 'node:assert/strict'
import { test } from 'node:test'
import { consensus, distanceYards } from './geo'

// 0.001 degrees of latitude is about 111.2 m.
const at = (userId: string, dLatM = 0, dLonM = 0) => ({ userId, lat: 46.2 + dLatM / 111_195, lon: -119.1 + dLonM / (111_195 * Math.cos((46.2 * Math.PI) / 180)) })

test('distanceYards matches a known baseline', () => {
  const a = at('a')
  const b = at('b', 91.44) // 100 yards north
  assert.ok(Math.abs(distanceYards(a, b) - 100) < 0.5)
  assert.equal(distanceYards(a, a), 0)
})

test('consensus needs two different users', () => {
  assert.equal(consensus([at('a'), at('a', 2)]), null)
  assert.equal(consensus([at('a')]), null)
  assert.equal(consensus([at('a'), at('b', 60)]), null)
})

test('consensus returns the median of agreeing users and ignores outliers', () => {
  const c = consensus([at('a', 0), at('b', 6), at('c', 3), at('d', 400)])
  assert.ok(c)
  assert.equal(c.users, 3)
  assert.ok(Math.abs(distanceYards(c, at('x', 3)) * 0.9144) < 1)
})
