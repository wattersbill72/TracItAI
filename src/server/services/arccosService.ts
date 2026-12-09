// ARCCOS_INTEGRATION: Implement these functions when API access is granted.
// API docs: https://www.postman.com/arccosgolf/arccos-public-api/
//
// Every Arccos code path is gated by `env.ARCCOS_ENABLED` (default false). The schema is ready:
//   sessions.arccos_round_id, shots.arccos_shot_id, sg_source = 'arccos_override'.
// Filling in these three functions, plus an OAuth connect flow, is the whole integration.

export class NotImplementedError extends Error {
  constructor(what: string) {
    super(`Arccos API integration not yet enabled: ${what}. Set ARCCOS_ENABLED=true and implement it.`)
    this.name = 'NotImplementedError'
  }
}

export interface ArccosRound {
  id: string
  playedOn: string
  courseName: string
  score: number | null
}

export interface ArccosShot {
  id: string
  holeNumber: number
  shotNumber: number
  club: string | null
  distanceYards: number | null
  /** Arccos-reported strokes gained, when the API provides it. */
  strokesGained: number | null
}

/** The user's recent Arccos rounds. */
export async function getRounds(_userId: string): Promise<ArccosRound[]> {
  throw new NotImplementedError('getRounds')
}

/** Every shot of one Arccos round. */
export async function getRoundShots(_roundId: string): Promise<ArccosShot[]> {
  throw new NotImplementedError('getRoundShots')
}

/** Copy an Arccos round onto a session: set arccos_round_id and arccos_shot_id, and mark SG as arccos_override. */
export async function syncRoundToSession(_arccosRoundId: string, _sessionId: string): Promise<void> {
  throw new NotImplementedError('syncRoundToSession')
}
