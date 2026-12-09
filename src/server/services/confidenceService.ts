import { classifyAngleFromName, type CameraAngle } from './gpmf'

/** Weights from Issue 031. Signals with no data contribute 0, so a first clip with only a camera name and a spoken hole scores 0.65. */
export const WEIGHTS = { gpmf: 0.4, gyro: 0.2, transcript: 0.25, timestamp: 0.15 } as const
export const AUTO_MATCH = 0.75
export const REVIEW_FLOOR = 0.5

export interface LearnedProfile {
  /** Lower-cased camera name -> angle the user previously confirmed for it. */
  deviceAngles: Record<string, 'dtl' | 'face_on'>
  /** Resting gyro vectors from clips the user resolved, by angle. */
  gyroSamples: { angle: 'dtl' | 'face_on'; gyro: number[] }[]
}

export interface ClassificationSignals {
  gpmfDeviceName: string | null
  gyroOrientation: number[] | null
  transcriptHole: number | null
  transcriptShotNum: number | null
  /** Mean extraction confidence of the spoken shots, 0..1. Defaults to 1. */
  transcriptConfidence?: number
  captureTimestamp: Date | null
  sessionDate: Date
  learned?: LearnedProfile
  /** Clips in the same round whose hole is already settled. */
  neighbors?: { timestamp: Date; hole: number }[]
}

export interface SignalBreakdown {
  name: 'gpmf' | 'gyro' | 'transcript' | 'timestamp'
  weight: number
  /** 0..1 */
  score: number
  contribution: number
  detail: string
}

export interface ConfidenceResult {
  overallScore: number
  angleClassification: CameraAngle
  angleConfidence: number
  holeAssignment: number | null
  holeConfidence: number
  signals: SignalBreakdown[]
  action: 'auto_match' | 'clarification_needed' | 'high_priority_review'
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))
const r3 = (n: number) => Math.round(n * 1000) / 1000
const dist = (a: number[], b: number[]) => Math.sqrt(a.reduce((s, v, i) => s + (v - (b[i] ?? 0)) ** 2, 0))

function centroid(samples: number[][]): number[] {
  return samples[0].map((_, j) => samples.reduce((s, v) => s + v[j], 0) / samples.length)
}

export function scoreClipAssignment(s: ClassificationSignals): ConfidenceResult {
  const learned = s.learned
  // GPMF: the camera name is the strongest angle evidence.
  const named = classifyAngleFromName(s.gpmfDeviceName)
  const learnedAngle = s.gpmfDeviceName ? learned?.deviceAngles[s.gpmfDeviceName.trim().toLowerCase()] : undefined
  let nameAngle: CameraAngle = 'unknown'
  let gpmfScore = 0
  let gpmfDetail = s.gpmfDeviceName ? `Camera name "${s.gpmfDeviceName}" is not DTL or FO` : 'No camera name in the clip metadata'
  if (named.angle !== 'unknown') {
    nameAngle = named.angle
    gpmfScore = 1
    gpmfDetail = `Camera name "${s.gpmfDeviceName}" means ${named.angle}`
  } else if (learnedAngle) {
    nameAngle = learnedAngle
    gpmfScore = 0.85
    gpmfDetail = `"${s.gpmfDeviceName}" was confirmed as ${learnedAngle} before`
  }

  // Gyro: nearest learned centroid. Needs at least two resolved clips for an angle to mean anything.
  let gyroScore = 0
  let gyroAngle: CameraAngle = 'unknown'
  let gyroDetail = 'No gyro profile learned yet'
  if (s.gyroOrientation && learned) {
    const cents = (['dtl', 'face_on'] as const)
      .map((angle) => ({ angle, g: learned.gyroSamples.filter((x) => x.angle === angle).map((x) => x.gyro) }))
      .filter((x) => x.g.length >= 2)
      .map((x) => ({ angle: x.angle, d: dist(s.gyroOrientation as number[], centroid(x.g)) }))
      .sort((a, b) => a.d - b.d)
    if (cents.length) {
      gyroAngle = cents[0].angle
      gyroScore = nameAngle !== 'unknown' && nameAngle !== gyroAngle ? 0 : clamp01(1 - cents[0].d / 0.1)
      gyroDetail = `Resting gyro is closest to your ${gyroAngle} clips`
    }
  }

  // Transcript: a spoken hole and shot number.
  const tScale = clamp01(s.transcriptConfidence ?? 1)
  const transcriptScore = clamp01((s.transcriptHole ? 0.6 : 0) + (s.transcriptHole && s.transcriptShotNum ? 0.4 : 0)) * tScale
  const transcriptDetail = s.transcriptHole
    ? `Spoken hole ${s.transcriptHole}${s.transcriptShotNum ? `, shot ${s.transcriptShotNum}` : ''}`
    : 'No hole mentioned in the audio'

  // Timestamp: close to a clip whose hole is already settled.
  let tsScore = 0
  let tsHole: number | null = null
  let tsDetail = 'No capture time or no settled neighbouring clip'
  if (s.captureTimestamp && s.neighbors?.length) {
    const dayGap = Math.abs(s.captureTimestamp.getTime() - s.sessionDate.getTime()) / 86_400_000
    if (dayGap > 1.5) tsDetail = 'Capture time is not on the round date (camera clock may be wrong)'
    else {
      const near = s.neighbors
        .map((n) => ({ hole: n.hole, min: Math.abs(n.timestamp.getTime() - (s.captureTimestamp as Date).getTime()) / 60_000 }))
        .sort((a, b) => a.min - b.min)[0]
      tsScore = clamp01(1 - (near.min - 10) / 50)
      tsHole = near.min <= 30 ? near.hole : null
      tsDetail = `${Math.round(near.min)} min from a clip on hole ${near.hole}`
    }
  }

  const signals: SignalBreakdown[] = [
    { name: 'gpmf', weight: WEIGHTS.gpmf, score: r3(gpmfScore), contribution: r3(WEIGHTS.gpmf * gpmfScore), detail: gpmfDetail },
    { name: 'gyro', weight: WEIGHTS.gyro, score: r3(gyroScore), contribution: r3(WEIGHTS.gyro * gyroScore), detail: gyroDetail },
    { name: 'transcript', weight: WEIGHTS.transcript, score: r3(transcriptScore), contribution: r3(WEIGHTS.transcript * transcriptScore), detail: transcriptDetail },
    { name: 'timestamp', weight: WEIGHTS.timestamp, score: r3(tsScore), contribution: r3(WEIGHTS.timestamp * tsScore), detail: tsDetail },
  ]
  const overallScore = r3(signals.reduce((a, x) => a + x.contribution, 0))

  const angle: CameraAngle = nameAngle !== 'unknown' ? nameAngle : gyroAngle
  const angleConfidence = nameAngle !== 'unknown' ? (named.angle !== 'unknown' ? named.confidence : 0.85) : r3(gyroScore * 0.7)
  const holeAssignment = s.transcriptHole ?? tsHole
  const holeConfidence = s.transcriptHole ? r3(transcriptScore) : tsHole ? r3(tsScore * 0.8) : 0

  return {
    overallScore,
    angleClassification: angle,
    angleConfidence,
    holeAssignment,
    holeConfidence,
    signals,
    action: overallScore >= AUTO_MATCH ? 'auto_match' : overallScore >= REVIEW_FLOOR ? 'clarification_needed' : 'high_priority_review',
  }
}

interface ResolvedRow {
  signals: unknown
  resolution: unknown
}

/** Builds the per-user profile from clarification rows the user resolved with "learn from this" on. */
export function buildLearnedProfile(rows: ResolvedRow[]): LearnedProfile {
  const profile: LearnedProfile = { deviceAngles: {}, gyroSamples: [] }
  // Newest first, so the most recent answer for a camera name wins.
  for (const r of rows) {
    const sig = (r.signals ?? {}) as { gpmfDeviceName?: string | null; gyroOrientation?: number[] | null }
    const angle = (r.resolution as { cameraAngle?: string } | null)?.cameraAngle
    if (angle !== 'dtl' && angle !== 'face_on') continue
    const key = sig.gpmfDeviceName?.trim().toLowerCase()
    if (key && !(key in profile.deviceAngles)) profile.deviceAngles[key] = angle
    if (Array.isArray(sig.gyroOrientation) && sig.gyroOrientation.length) profile.gyroSamples.push({ angle, gyro: sig.gyroOrientation })
  }
  return profile
}
