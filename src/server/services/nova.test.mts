import assert from 'node:assert/strict'
import { test } from 'node:test'
import './testEnv'

const { buildPrompt, normalizeClub, parseNovaOutput } = await import('./novaService')

test('club normalisation', () => {
  assert.equal(normalizeClub('six iron'), '6i')
  assert.equal(normalizeClub('6-iron'), '6i')
  assert.equal(normalizeClub('7i'), '7i')
  assert.equal(normalizeClub('Driver'), 'DR')
  assert.equal(normalizeClub('pitching wedge'), 'PW')
  assert.equal(normalizeClub('putter'), 'PT')
  assert.equal(normalizeClub('three wood'), '3W')
  assert.equal(normalizeClub('spoon'), null)
  assert.equal(normalizeClub(null), null)
  assert.equal(normalizeClub('one iron'), null)
})

test('prompt carries context and the transcript, and keeps the spec wording', () => {
  const p = buildPrompt({ courseName: 'Meadow Springs', sessionDate: '2026-05-25', teeName: 'White', teeYards: 6100, holes: [{ hole: 1, par: 4, yards: 400 }] }, 'Hole "seven" six iron')
  assert.ok(p.includes('Course: Meadow Springs') && p.includes('Tees: White (6100 yards)'))
  assert.ok(p.includes(`"hole":1`) && p.includes("Hole 'seven' six iron"))
  assert.ok(p.includes('Return ONLY a JSON array. No preamble, no explanation.'))
})

test('parses a fenced reply with multiple shots and normalises fields', () => {
  const reply = 'Here you go:\n```json\n[{"hole":7,"shot_number":1,"club":"six iron","distance_yards":"247","lie":"Fairway","shot_result":"left rough","conditions":["into wind"],"swing_thoughts":"came off it","confidence":0.87},{"hole":7,"shot_number":2,"club":"pitching wedge","distance_yards":42,"lie":"light rough","shot_result":"green","conditions":null,"swing_thoughts":null,"confidence":0.7}]\n```'
  const shots = parseNovaOutput(reply)
  assert.equal(shots.length, 2)
  assert.deepEqual(shots[0], { hole: 7, shotNumber: 1, club: '6i', distanceYards: 247, lie: 'fairway', shotResult: 'left_rough', conditions: ['into wind'], swingThoughts: 'came off it', confidence: 0.87 })
  assert.equal(shots[1].lie, 'rough')
  assert.equal(shots[1].club, 'PW')
})

test('invalid values become null, junk becomes an empty list, empty shots are dropped', () => {
  const [s] = parseNovaOutput('[{"hole":99,"shot_number":"x","club":"hammer","distance_yards":5000,"lie":"moon","shot_result":"??","confidence":7}]')
  assert.equal(s, undefined) // nothing usable survives, so the shot is dropped
  const [t] = parseNovaOutput('[{"hole":99,"club":"7 iron","distance_yards":5000,"lie":"moon","confidence":7}]')
  assert.equal(t.hole, null)
  assert.equal(t.distanceYards, null)
  assert.equal(t.lie, null)
  assert.equal(t.club, '7i')
  assert.equal(t.confidence, 1)
  assert.deepEqual(parseNovaOutput('no json here'), [])
  assert.deepEqual(parseNovaOutput('[not json]'), [])
  assert.deepEqual(parseNovaOutput('{"hole":1}'), [])
})
