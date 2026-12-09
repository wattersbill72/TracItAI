import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compare, contextStats, practiceGapPatterns, type CtxShot } from './comparisonMath'

const mk = (n: number, withTags: string[][] = [], dist: number | null = 170): CtxShot[] => Array.from({ length: n }, (_, i) => ({ tags: withTags[i] ?? [], distanceYards: dist }))

test('context stats: rates, average distance, top tag', () => {
  const s = contextStats([{ tags: ['pull', 'early_release'], distanceYards: 170 }, { tags: ['pull'], distanceYards: 180 }, { tags: [], distanceYards: null }, { tags: ['pure'], distanceYards: 175 }])
  assert.equal(s.pullRate, 0.5)
  assert.equal(s.earlyReleaseRate, 0.25)
  assert.equal(s.avgDistance, 175)
  assert.equal(s.topTag, 'pull')
})

test('compare: needs five shots on each side', () => {
  const c = compare(mk(4), mk(10, Array(10).fill(['pull'])))
  assert.equal(c.enough, false)
  assert.deepEqual(c.gaps, [])
})

test('compare: flags a course rate more than 15 points worse', () => {
  const range = mk(10, [['pull'], ['early_release']])
  const course = mk(10, [['pull'], ['pull'], ['pull'], ['early_release'], ['early_release'], ['early_release']])
  const c = compare(range, course)
  assert.deepEqual(c.gaps.map((g) => g.metric).sort(), ['early_release', 'pull'])
})

test('compare: exactly 15 points is not a gap; a better course is never a gap', () => {
  assert.deepEqual(compare(mk(20, [['pull'], ['pull'], ['pull']]), mk(20, [['pull'], ['pull'], ['pull'], ['pull'], ['pull'], ['pull']])).gaps, [])
  assert.deepEqual(compare(mk(10, Array(5).fill(['pull'])), mk(10)).gaps, [])
})

test('practice gap patterns: one alert card per club', () => {
  const m = new Map([['6i', { range: mk(10, [['pull']]), course: mk(10, Array(5).fill(['pull'])) }]])
  const p = practiceGapPatterns(m)
  assert.equal(p.length, 1)
  assert.equal(p[0].key, 'practice_gap:6i')
  assert.match(p[0].description, /10% on the range and 50% on the course/)
})
