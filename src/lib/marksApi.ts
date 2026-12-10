import { api } from './api'

export interface HoleMark {
  hole: number
  kind: 'tee' | 'green'
  teeName: string
  lat: number
  lon: number
  source: 'own' | 'shared'
  accuracyM: number | null
  users: number
}

export const getMarks = (courseId: string) => api.get<{ marks: HoleMark[] }>(`/api/courses/${courseId}/marks`)
export const saveMark = (courseId: string, m: { hole: number; kind: 'tee' | 'green'; teeName?: string; lat: number; lon: number; accuracyM: number }) =>
  api.put<{ marks: HoleMark[] }>(`/api/courses/${courseId}/marks`, m)
export const clearMark = (courseId: string, hole: number, kind: 'tee' | 'green', teeName?: string) =>
  api.delete<{ marks: HoleMark[] }>(`/api/courses/${courseId}/marks?${new URLSearchParams({ hole: String(hole), kind, ...(teeName && { teeName }) })}`)

export interface GpsFix {
  lat: number
  lon: number
  accuracyM: number
}

/**
 * Best position fix within `maxMs`: watches the GPS, returns early once accuracy is good (<= goodM metres),
 * otherwise the most accurate fix seen. Rejects with a readable message when location is unavailable or denied.
 */
export function bestFix(maxMs = 8000, goodM = 8): Promise<GpsFix> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('This device cannot provide a location.'))
    let best: GpsFix | null = null
    let done = false
    const finish = (fn: () => void) => {
      if (done) return
      done = true
      navigator.geolocation.clearWatch(id)
      clearTimeout(timer)
      fn()
    }
    const id = navigator.geolocation.watchPosition(
      (p) => {
        const fix = { lat: p.coords.latitude, lon: p.coords.longitude, accuracyM: p.coords.accuracy }
        if (!best || fix.accuracyM < best.accuracyM) best = fix
        if (fix.accuracyM <= goodM) finish(() => resolve(fix))
      },
      (e) => finish(() => reject(new Error(e.code === e.PERMISSION_DENIED ? 'Location permission is off. Allow location for this site and try again.' : 'Could not get a GPS fix. Move to open sky and try again.'))),
      { enableHighAccuracy: true, maximumAge: 0, timeout: maxMs + 4000 },
    )
    const timer = setTimeout(() => finish(() => (best ? resolve(best) : reject(new Error('Could not get a GPS fix. Move to open sky and try again.')))), maxMs)
  })
}
