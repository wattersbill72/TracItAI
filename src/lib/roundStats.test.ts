import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { HoleSummaryDto, RoundHole, ShotDto } from './roundApi'
import { computeStats, entryStatus, fmtToPar, scoreTone } from './roundStats'

const holes: RoundHole[] = [
  { number: 1, par: 4, yards: 400 },
  { number: 2, par: 3, yards: 150 },
  { number: 3, par: 5, yards: 520 },
]
const sum = (n: number, o: Partial<HoleSummaryDto>): HoleSummaryDto => ({
  holeNumber: n, par: null, score: null, fairwayHit: null, fairwayMissDirection: null, gir: null, putts: null, penaltyStrokes: 0, notes: null, ...o,
})

test('score tones', () => {
  assert.equal(scoreTone(3, 5), 'eagle')
  assert.equal(scoreTone(3, 4), 'birdie')
  assert.equal(scoreTone(4, 4), 'par')
  assert.equal(scoreTone(5, 4), 'bogey')
  assert.equal(scoreTone(6, 4), 'double')
})

test('entry status', () => {
  assert.equal(entryStatus(sum(1, { score: 4 }), 0), 'complete')
  assert.equal(entryStatus(undefined, 2), 'partial')
  assert.equal(entryStatus(sum(1, {}), 0), 'partial')
  assert.equal(entryStatus(undefined, 0), 'none')
})

test('stats ignore par 3s for fairways and unentered holes', () => {
  const s = computeStats(
    holes,
    [sum(1, { score: 5, fairwayHit: true, gir: false, putts: 2 }), sum(2, { score: 3, fairwayHit: true, gir: true, putts: 1 }), sum(3, {})],
    [],
  )
  assert.equal(s.holesEntered, 2)
  assert.equal(s.totalScore, 8)
  assert.equal(s.scoreToPar, 1)
  assert.deepEqual([s.firHit, s.firPossible], [1, 1])
  assert.deepEqual([s.girHit, s.girPossible], [1, 2])
  assert.equal(s.putts, 3)
  assert.equal(s.sg, null)
})

test('SG sums by category only when shots have SG', () => {
  const shot = (cat: ShotDto['sgCategory'], v: number | null): ShotDto => ({
    id: String(Math.random()), holeNumber: 1, shotNumber: 1, club: null, distanceYards: null, distanceSource: null, lie: null, shotResult: null, pinDistanceFeet: null, sgTotal: v, sgCategory: cat, entryMethod: 'form',
  })
  const s = computeStats(holes, [], [shot('off_tee', 0.25), shot('putting', -0.5), shot('approach', null)])
  assert.ok(s.sg)
  assert.equal(s.sg.offTee, 0.25)
  assert.equal(s.sg.putting, -0.5)
  assert.equal(s.sg.total, -0.25)
})

test('to-par formatting', () => {
  assert.equal(fmtToPar(0), 'E')
  assert.equal(fmtToPar(3), '+3')
  assert.equal(fmtToPar(-2), '−2')
})
