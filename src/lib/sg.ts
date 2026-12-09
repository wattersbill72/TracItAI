import { SG_BASELINE, type BaselineLie } from './sg-baseline'

/** Pure strokes-gained calculations. No I/O. See docs/requirements/issue-023-sg-engine.md for conventions. */

export type Lie = 'tee' | 'fairway' | 'rough' | 'deep_rough' | 'sand' | 'recovery' | 'fringe' | 'green'
export type ShotResult = 'fairway' | 'left_rough' | 'right_rough' | 'sand' | 'ob' | 'water' | 'green' | 'holed'
export type SGCategory = 'off_tee' | 'approach' | 'around_green' | 'putting'

export interface ShotInput {
  holeNumber: number
  shotNumber: number
  lie: Lie | null
  /** Yards to the pin before the shot. Tee shots default to the hole's yardage. Putts: feet / 3. */
  distanceYards: number | null
  shotResult: ShotResult | null
  /** Feet to the pin after the shot, when it finished on the green. */
  pinDistanceFeet: number | null
}

export interface HoleInput {
  number: number
  par: number
  yards: number | null
}

export interface ShotSG {
  sgTotal: number
  category: SGCategory
}

const FEET_PER_YARD = 3

const LIE_TABLE: Record<Lie, BaselineLie> = {
  tee: 'tee',
  fairway: 'fairway',
  rough: 'rough',
  deep_rough: 'rough',
  sand: 'sand',
  recovery: 'recovery',
  fringe: 'fairway', // no published fringe table; closest is a good short-game lie
  green: 'green',
}

export function isPenaltyShot(shotResult: string | null | undefined): boolean {
  return shotResult === 'ob' || shotResult === 'water'
}

function interpolate(points: [number, number][], d: number): number {
  if (d <= points[0][0]) return points[0][1]
  for (let i = 1; i < points.length; i++) {
    const [x1, y1] = points[i]
    if (d <= x1) {
      const [x0, y0] = points[i - 1]
      return y0 + ((y1 - y0) * (d - x0)) / (x1 - x0)
    }
  }
  const [xa, ya] = points[points.length - 2]
  const [xb, yb] = points[points.length - 1]
  return yb + ((yb - ya) / (xb - xa)) * (d - xb) // extrapolate the final slope
}

/** Expected strokes to hole out. `distance` is yards, or feet when `unit` is 'feet'. Distance 0 = holed. */
export function getExpectedStrokes(lie: string, distance: number, unit: 'yards' | 'feet' = 'yards'): number {
  if (!(distance > 0)) return 0
  const table = LIE_TABLE[lie as Lie]
  if (!table) throw new Error(`Unknown lie: ${lie}`)
  if (table === 'green') return interpolate(SG_BASELINE.green, unit === 'feet' ? distance : distance * FEET_PER_YARD)
  return interpolate(SG_BASELINE[table], unit === 'feet' ? distance / FEET_PER_YARD : distance)
}

/**
 * SG for one shot: E(start) - E(end) - 1 (- 1 more for a penalty stroke).
 * End distance is feet; endLie 'holed' (or distance 0) means the ball is in the hole.
 */
export function calculateShotSG(
  startLie: string,
  startDistanceYards: number,
  endLie: string,
  endDistanceFeet: number,
  penaltyStrokes = 0,
): number {
  const start = getExpectedStrokes(startLie, startDistanceYards)
  const end = endLie === 'holed' ? 0 : getExpectedStrokes(endLie, endDistanceFeet, 'feet')
  return round3(start - end - 1 - penaltyStrokes)
}

export function categorizeShotType(
  shotNumber: number,
  holePar: number,
  startLie: string,
  startDistanceYards: number,
): SGCategory {
  if (startLie === 'green') return 'putting'
  if (shotNumber === 1 && (holePar === 4 || holePar === 5)) return 'off_tee'
  if (startLie === 'fringe' || startLie === 'sand' || startDistanceYards <= 30) return 'around_green'
  return 'approach'
}

const round3 = (n: number) => Math.round(n * 1000) / 1000

function startOf(shot: ShotInput, hole: HoleInput): { lie: Lie; yards: number } | null {
  if (!shot.lie) return null
  const yards = shot.distanceYards ?? (shot.shotNumber === 1 && shot.lie === 'tee' ? hole.yards : null)
  return yards && yards > 0 ? { lie: shot.lie, yards } : null
}

/**
 * SG for every shot on one hole, aligned to the input order (null where the data cannot support a value).
 * Pass `holeComplete` when the hole's score is known to equal the shot count, so the last shot holes out.
 */
export function computeHoleShotSG(shots: ShotInput[], hole: HoleInput, holeComplete = false): (ShotSG | null)[] {
  const sorted = [...shots].sort((a, b) => a.shotNumber - b.shotNumber)
  const results = new Map<ShotInput, ShotSG | null>()

  sorted.forEach((shot, i) => {
    const start = startOf(shot, hole)
    if (!start) return void results.set(shot, null)
    const next = sorted[i + 1]
    const nextStart = next ? startOf(next, hole) : null
    const penalty = isPenaltyShot(shot.shotResult)

    let endLie: string
    let endFeet: number
    if (shot.shotResult === 'holed' || (!next && holeComplete)) {
      endLie = 'holed'
      endFeet = 0
    } else if (penalty) {
      if (!nextStart) return void results.set(shot, null)
      endLie = nextStart.lie
      endFeet = nextStart.yards * FEET_PER_YARD
    } else if (shot.shotResult === 'green' && shot.pinDistanceFeet && shot.pinDistanceFeet > 0) {
      endLie = 'green'
      endFeet = shot.pinDistanceFeet
    } else if (nextStart) {
      endLie = nextStart.lie
      endFeet = nextStart.yards * FEET_PER_YARD
    } else {
      return void results.set(shot, null)
    }

    results.set(shot, {
      sgTotal: calculateShotSG(start.lie, start.yards, endLie, endFeet, penalty ? 1 : 0),
      category: categorizeShotType(shot.shotNumber, hole.par, start.lie, start.yards),
    })
  })
  return shots.map((s) => results.get(s) ?? null)
}

export interface RoundSG {
  sgTotal: number
  sgOffTee: number
  sgApproach: number
  sgAroundGreen: number
  sgPutting: number
}

export function calculateRoundSG(shots: ShotInput[], holes: (HoleInput & { complete?: boolean })[]): RoundSG {
  const totals: RoundSG = { sgTotal: 0, sgOffTee: 0, sgApproach: 0, sgAroundGreen: 0, sgPutting: 0 }
  for (const hole of holes) {
    const onHole = shots.filter((s) => s.holeNumber === hole.number)
    computeHoleShotSG(onHole, hole, hole.complete).forEach((sg) => {
      if (!sg) return
      totals.sgTotal += sg.sgTotal
      if (sg.category === 'off_tee') totals.sgOffTee += sg.sgTotal
      else if (sg.category === 'approach') totals.sgApproach += sg.sgTotal
      else if (sg.category === 'around_green') totals.sgAroundGreen += sg.sgTotal
      else totals.sgPutting += sg.sgTotal
    })
  }
  return Object.fromEntries(Object.entries(totals).map(([k, v]) => [k, round3(v)])) as unknown as RoundSG
}
