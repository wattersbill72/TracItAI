import assert from 'node:assert/strict'
import { test } from 'node:test'
import { correlations, parseFilter, parseRange, phi, previousWindow, rangeStart, type TaggedShot } from './trendsMath'

const shot = (i: number, ...tags: [string, string][]): TaggedShot => ({ id: String(i), tags: tags.map(([key, category]) => ({ key, category })) })

test('phi: perfect, none, negative, empty margin', () => {
  assert.equal(phi(10, 0, 0, 10), 1)
  assert.equal(phi(5, 5, 5, 5), 0)
  assert.equal(phi(0, 10, 10, 0), -1)
  assert.equal(phi(0, 0, 5, 5), 0)
})

test('correlations: strong pair found, noise and tiny samples excluded', () => {
  const shots: TaggedShot[] = []
  for (let i = 0; i < 12; i++) shots.push(shot(i, ['early_release', 'swing_feel'], ['pull', 'ball_flight']))
  for (let i = 12; i < 24; i++) shots.push(shot(i, ['smooth', 'swing_feel'], ['pure', 'ball_flight']))
  const found = correlations(shots, ['swing_feel'], ['ball_flight'])
  assert.deepEqual(found.map((c) => [c.cause, c.effect]).sort(), [['early_release', 'pull'], ['smooth', 'pure']])
  assert.ok(found[0].correlation >= 0.99 && found[0].sampleSize === 24)
  assert.deepEqual(correlations(shots.slice(0, 10), ['swing_feel'], ['ball_flight']), []) // under 20 shots
  const noise: TaggedShot[] = []
  for (let i = 0; i < 40; i++) noise.push(shot(i, [i % 2 ? 'smooth' : 'rushed', 'swing_feel'], [i % 4 < 2 ? 'pull' : 'pure', 'ball_flight']))
  assert.deepEqual(correlations(noise, ['swing_feel'], ['ball_flight']), [])
})

test('correlations ignore untagged shots in the sample size and need 3 co-occurrences', () => {
  const shots: TaggedShot[] = Array.from({ length: 30 }, (_, i) => shot(i)) // untagged
  assert.deepEqual(correlations(shots, ['swing_feel'], ['ball_flight']), [])
  const few: TaggedShot[] = [shot(1, ['rushed', 'swing_feel'], ['thin', 'ball_flight']), shot(2, ['rushed', 'swing_feel'], ['thin', 'ball_flight'])]
  for (let i = 3; i < 30; i++) few.push(shot(i, ['smooth', 'swing_feel']))
  assert.deepEqual(correlations(few, ['swing_feel'], ['ball_flight']), [])
})

test('range handling', () => {
  const now = new Date('2026-06-15T12:00:00Z')
  assert.equal(rangeStart('30', now), '2026-05-16')
  assert.equal(rangeStart('7', now), '2026-06-08')
  assert.equal(rangeStart('season', now), '2026-01-01')
  assert.equal(parseRange('90'), '90')
  assert.equal(parseRange('bogus'), '30')
  assert.equal(parseRange(undefined, '90'), '90')
})

test('previousWindow: equal-length span before the range; none for season', () => {
  const now = new Date('2026-06-30T12:00:00Z')
  assert.deepEqual(previousWindow('30', now), { from: '2026-05-01', to: '2026-05-31' })
  assert.equal(previousWindow('season', now), null)
})

test('parseFilter: keeps well-formed club and tag, drops the rest', () => {
  assert.deepEqual(parseFilter({ club: 'Driver', tag: 'early_release' }), { club: 'Driver', tag: 'early_release' })
  assert.deepEqual(parseFilter({ club: '', tag: 'Bad Tag!' }), { club: undefined, tag: undefined })
  assert.deepEqual(parseFilter({ club: ['7i', 'x'] }), { club: '7i', tag: undefined })
})
