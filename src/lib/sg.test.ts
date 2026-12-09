import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SG_BASELINE } from './sg-baseline'
import { calculateRoundSG, calculateShotSG, categorizeShotType, computeHoleShotSG, getExpectedStrokes, isPenaltyShot } from './sg'

const near = (a: number, b: number, eps = 0.0015) => assert.ok(Math.abs(a - b) <= eps, `${a} != ${b}`)

test('baseline tables are monotonic increasing with distance (sand excepted: published values dip near 100 yd)', () => {
  for (const [lie, pts] of Object.entries(SG_BASELINE)) {
    if (lie === 'sand') continue
    for (let i = 1; i < pts.length; i++) assert.ok(pts[i][1] >= pts[i - 1][1], `${lie} not monotonic at ${pts[i][0]}`)
  }
})

test('expected strokes: exact points, interpolation, clamp, extrapolation, holed', () => {
  near(getExpectedStrokes('fairway', 100), 2.8)
  near(getExpectedStrokes('fairway', 110), 2.825)
  assert.equal(getExpectedStrokes('fairway', 0), 0)
  assert.equal(getExpectedStrokes('green', 0), 0)
  near(getExpectedStrokes('fairway', 1), 2.1) // clamp below the table
  assert.ok(getExpectedStrokes('tee', 650) > getExpectedStrokes('tee', 600)) // extrapolates
  near(getExpectedStrokes('green', 10, 'feet'), 1.61)
  near(getExpectedStrokes('green', 10 / 3), 1.61) // yards -> feet
  assert.throws(() => getExpectedStrokes('moon', 100))
})

test('par 3 tee shot to 12 ft: gains vs baseline', () => {
  const sg = calculateShotSG('tee', 150, 'green', 12)
  const expected = getExpectedStrokes('tee', 150) - getExpectedStrokes('green', 12, 'feet') - 1
  near(sg, expected)
  assert.ok(sg > 0.1)
  assert.equal(categorizeShotType(1, 3, 'tee', 150), 'approach')
})

test('fairway approach to the green', () => {
  const sg = calculateShotSG('fairway', 150, 'green', 20)
  near(sg, getExpectedStrokes('fairway', 150) - 1.87 - 1)
  near(getExpectedStrokes('fairway', 150), 2.945)
  assert.equal(categorizeShotType(2, 4, 'fairway', 150), 'approach')
})

test('greenside chip: fringe lie -> around green', () => {
  const sg = calculateShotSG('fringe', 8, 'green', 4)
  assert.ok(sg > -0.3 && sg < 0.6)
  assert.equal(categorizeShotType(3, 4, 'fringe', 8), 'around_green')
  assert.equal(categorizeShotType(3, 4, 'rough', 25), 'around_green')
})

test('putts: holing a 10 footer vs a three-putt start', () => {
  near(calculateShotSG('green', 10 / 3, 'holed', 0), 1.61 - 1)
  assert.equal(categorizeShotType(3, 4, 'green', 3), 'putting')
  assert.ok(calculateShotSG('green', 10 / 3, 'green', 8) < 0)
})

test('penalty: OB replays the stroke, so -2 vs an identical re-hit', () => {
  assert.ok(isPenaltyShot('ob') && isPenaltyShot('water') && !isPenaltyShot('green'))
  near(calculateShotSG('tee', 400, 'tee', 400 * 3, 1), -2)
})

test('off the tee only on par 4/5 shot 1', () => {
  assert.equal(categorizeShotType(1, 4, 'tee', 400), 'off_tee')
  assert.equal(categorizeShotType(1, 5, 'tee', 520), 'off_tee')
  assert.equal(categorizeShotType(2, 5, 'fairway', 250), 'approach')
})

test('hole sequence links shots; unknown data yields null, not a guess', () => {
  const hole = { number: 1, par: 4, yards: 400 }
  const shots = [
    { holeNumber: 1, shotNumber: 1, lie: 'tee' as const, distanceYards: null, shotResult: 'fairway' as const, pinDistanceFeet: null },
    { holeNumber: 1, shotNumber: 2, lie: 'fairway' as const, distanceYards: 150, shotResult: 'green' as const, pinDistanceFeet: 20 },
    { holeNumber: 1, shotNumber: 3, lie: 'green' as const, distanceYards: 20 / 3, shotResult: null, pinDistanceFeet: null },
  ]
  const noEnd = computeHoleShotSG(shots, hole)
  assert.ok(noEnd[0] && noEnd[1])
  assert.equal(noEnd[2], null) // last putt, hole not complete
  const done = computeHoleShotSG(shots, hole, true)
  assert.ok(done[2] && done[2].category === 'putting')
  const sum = done.reduce((s, x) => s + (x?.sgTotal ?? 0), 0)
  // Telescoping: total SG = E(tee 400) - strokes taken (3)
  near(sum, getExpectedStrokes('tee', 400) - 3, 0.01)
})

test('round totals roll up by category and match the telescoped total', () => {
  const holes = [{ number: 1, par: 4, yards: 400, complete: true }]
  const shots = [
    { holeNumber: 1, shotNumber: 1, lie: 'tee' as const, distanceYards: 400, shotResult: 'fairway' as const, pinDistanceFeet: null },
    { holeNumber: 1, shotNumber: 2, lie: 'fairway' as const, distanceYards: 150, shotResult: 'green' as const, pinDistanceFeet: 20 },
    { holeNumber: 1, shotNumber: 3, lie: 'green' as const, distanceYards: 20 / 3, shotResult: 'holed' as const, pinDistanceFeet: null },
  ]
  const r = calculateRoundSG(shots, holes)
  near(r.sgTotal, r.sgOffTee + r.sgApproach + r.sgAroundGreen + r.sgPutting, 0.004)
  assert.ok(r.sgOffTee !== 0 && r.sgApproach !== 0 && r.sgPutting !== 0)
})
