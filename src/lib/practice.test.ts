import assert from 'node:assert/strict'
import { test } from 'node:test'
import { groupByClub, summarizeShortGame, type PracticeShot } from './practice'
import { rangeShotSchema, shortGameShotSchema } from './schemas/practice'

const shot = (p: Partial<PracticeShot>): PracticeShot => ({ id: 'x', shotNumber: 1, club: 'PW', shotType: 'chip', distanceYards: 30, pinDistanceFeet: null, shotResult: null, drill: null, swingThoughts: null, ...p })

test('groupByClub: biggest group first, entry order inside', () => {
  const g = groupByClub([{ club: 'DR', shotNumber: 1 }, { club: '6i', shotNumber: 2 }, { club: '6i', shotNumber: 1 }, { club: null, shotNumber: 1 }])
  assert.deepEqual(g.map((x) => [x.club, x.shots.length]), [['6i', 2], ['DR', 1], ['Unknown', 1]])
  assert.deepEqual(g[0].shots.map((s) => s.shotNumber), [1, 2])
})

test('short game summary: chip bands and putt make rates', () => {
  const list = [
    shot({ distanceYards: 29 }), shot({ distanceYards: 31 }), shot({ club: 'SW', distanceYards: 15 }),
    shot({ shotType: 'putt', club: 'PT', distanceYards: null, pinDistanceFeet: 12, shotResult: 'holed' }),
    shot({ shotType: 'putt', club: 'PT', distanceYards: null, pinDistanceFeet: 11 }),
    shot({ shotType: 'putt', club: 'PT', distanceYards: null, pinDistanceFeet: 7, shotResult: 'holed' }),
  ]
  const s = summarizeShortGame(list)
  assert.equal(s.chipping.total, 3)
  assert.deepEqual(s.chipping.rows[0], { club: 'PW', yards: 30, shots: 2 })
  assert.deepEqual(s.putting.rows, [{ label: '5–10 ft', shots: 1, made: 1, pct: 100 }, { label: '10–15 ft', shots: 2, made: 1, pct: 50 }])
})

test('short game schema: wedges for chips, putter for putts, distance caps', () => {
  assert.ok(shortGameShotSchema.safeParse({ shotType: 'chip', club: 'PW', distance: 30 }).success)
  assert.ok(!shortGameShotSchema.safeParse({ shotType: 'chip', club: 'DR', distance: 30 }).success)
  assert.ok(!shortGameShotSchema.safeParse({ shotType: 'chip', club: 'PW', distance: 51 }).success)
  assert.ok(shortGameShotSchema.safeParse({ shotType: 'putt', club: 'PT', distance: 60, made: true }).success)
  assert.ok(!shortGameShotSchema.safeParse({ shotType: 'putt', club: 'PW', distance: 10 }).success)
})

test('range schema: a club is required', () => {
  assert.ok(rangeShotSchema.safeParse({ club: '6i' }).success)
  assert.ok(!rangeShotSchema.safeParse({ drill: 'ladder' }).success)
})
