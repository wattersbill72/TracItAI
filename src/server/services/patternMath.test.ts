import assert from 'node:assert/strict'
import { test } from 'node:test'
import { backNine, causeEffect, clubOutlier, improvement, mentalGap, type PatternShot } from './patternMath'

let n = 0
function shot(p: Partial<PatternShot> & { tags?: string[] }): PatternShot {
  const tags = p.tags ?? []
  return {
    id: `s${n++}`, sessionId: 'r1', roundDate: '2026-01-01', holeNumber: 1, club: '7i', sgTotal: 0,
    confirmed: tags.map((key) => ({ key, category: key === 'ball_back' ? 'setup' : 'ball_flight' })),
    ...p, tags,
  }
}
const many = (k: number, f: () => PatternShot) => Array.from({ length: k }, f)

test('cause-effect: reports the conditional rate and severity', () => {
  const xs = [
    ...many(8, () => shot({ tags: ['ball_back', 'early_release_x'] })),
    ...many(2, () => shot({ tags: ['ball_back'] })),
    ...many(20, () => shot({ tags: ['pure'] })),
  ].map((s) => ({ ...s, confirmed: s.tags.map((key) => ({ key, category: key === 'ball_back' ? 'setup' : 'ball_flight' })) }))
  const p = causeEffect(xs, ['setup'], ['ball_flight'])
  assert.equal(p[0].key, 'cause_effect:ball_back:early_release_x')
  assert.equal(p[0].severity, 'alert')
  assert.equal(p[0].metricValue, 0.8)
})

test('cause-effect: nothing under the 15-shot floor', () => {
  assert.deepEqual(causeEffect(many(10, () => shot({ tags: ['ball_back', 'pull'] })), ['setup'], ['ball_flight']), [])
})

test('back nine: flags a 10+ point gap and counts rounds', () => {
  const xs = [
    ...many(20, () => shot({ holeNumber: 3, tags: [] })),
    ...many(20, () => shot({ holeNumber: 14, tags: [] })),
  ]
  for (let i = 0; i < 4; i++) xs[i].tags = ['pull']
  for (let i = 20; i < 28; i++) xs[i].tags = ['pull']
  const p = backNine(xs)
  assert.equal(p.length, 1)
  assert.match(p[0].description, /20% vs holes 10–18 40%/)
  assert.match(p[0].description, /1 of 1 rounds/)
})

test('back nine: silent when the gap is small', () => {
  const xs = [...many(20, () => shot({ holeNumber: 2 })), ...many(20, () => shot({ holeNumber: 12 }))]
  xs[0].tags = ['pull']; xs[20].tags = ['pull']
  assert.deepEqual(backNine(xs), [])
})

test('mental gap: committed vs tentative', () => {
  const xs = [...many(8, () => shot({ tags: ['committed'], sgTotal: 0.2 })), ...many(8, () => shot({ tags: ['tentative'], sgTotal: -0.3 }))]
  const p = mentalGap(xs)
  assert.equal(p.length, 1)
  assert.equal(p[0].metricValue, 0.5)
  assert.match(p[0].description, /\+0\.20 SG vs 'tentative' at −0\.30 SG/)
  assert.deepEqual(mentalGap(xs.slice(0, 8)), [])
})

test('club outlier: driver pulls far more than the rest', () => {
  const d = many(20, () => shot({ club: 'Driver' })); for (let i = 0; i < 12; i++) d[i].tags = ['pull']
  const r = many(40, () => shot({ club: '7i' })); for (let i = 0; i < 10; i++) r[i].tags = ['pull']
  const p = clubOutlier([...d, ...r])
  assert.equal(p.length, 1)
  assert.equal(p[0].key, 'club_outlier:Driver:pull')
  assert.match(p[0].description, /60%.*25%/)
})

test('improvement: needs four rounds and a real drop', () => {
  const mk = (id: string, date: string, rate: number) => many(10, () => shot({ sessionId: id, roundDate: date })).map((s, i) => ({ ...s, tags: i < rate ? ['early_release'] : [] }))
  const xs = [...mk('a', '2026-01-01', 5), ...mk('b', '2026-01-08', 4), ...mk('c', '2026-01-15', 2), ...mk('d', '2026-01-22', 2)]
  const p = improvement(xs, ['early_release'])
  assert.equal(p.length, 1)
  assert.match(p[0].description, /45% to 20%/)
  assert.deepEqual(improvement(xs.slice(10), ['early_release']), [])
})
