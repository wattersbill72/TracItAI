import { db } from '../db'
import { telemetryEvents } from '../db/schema'

type Props = Record<string, string | number | boolean | null>

export interface TelemetryInput {
  eventType: string
  userId?: string | null
  properties?: Props
  ipHash?: string | null
  deviceType?: string | null
}

/** Fire-and-forget: never throws. Await it before responding on serverless so the write is not dropped. */
export async function recordEvent(e: TelemetryInput): Promise<void> {
  try {
    await db.insert(telemetryEvents).values({
      eventType: e.eventType,
      userId: e.userId ?? null,
      properties: e.properties ?? null,
      ipHash: e.ipHash ?? null,
      deviceType: e.deviceType ?? null,
    })
  } catch {
    // telemetry must never break a request
  }
}

export function deviceTypeFromUserAgent(ua: string | undefined): string {
  if (!ua) return 'unknown'
  if (/ipad|tablet/i.test(ua)) return 'tablet'
  if (/mobi|iphone|android/i.test(ua)) return 'mobile'
  return 'desktop'
}
