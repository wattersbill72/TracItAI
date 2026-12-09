import { useEffect } from 'react'
import { refreshSession } from '@/lib/api'
import { useAuthStore } from '@/stores/authStore'

const REFRESH_INTERVAL_MS = 14 * 60 * 1000 // access tokens live 15 min

/** Call once at the app root: restores the session on load and keeps the token fresh. */
export function useAuthBootstrap() {
  const accessToken = useAuthStore((s) => s.accessToken)

  useEffect(() => {
    refreshSession()
      .catch(() => {})
      .finally(() => useAuthStore.getState().finishLoading())
  }, [])

  useEffect(() => {
    if (!accessToken) return
    const id = setTimeout(() => {
      refreshSession().catch(() => {})
    }, REFRESH_INTERVAL_MS)
    return () => clearTimeout(id)
  }, [accessToken])
}
