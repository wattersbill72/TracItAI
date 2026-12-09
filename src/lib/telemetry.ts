import { useAuthStore } from '@/stores/authStore'

type TelemetryProperties = Record<string, string | number | boolean | null | undefined>

export async function trackEvent(
  eventType: string,
  properties?: TelemetryProperties,
): Promise<void> {
  try {
    const token = useAuthStore.getState().accessToken
    await fetch('/api/telemetry', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ eventType, properties }),
    })
  } catch {
    // fire and forget — never throws
  }
}
