import { useCallback } from 'react'
import { login as loginRequest, logout as logoutRequest } from '@/lib/authApi'
import { refreshSession } from '@/lib/api'
import { useAuthStore } from '@/stores/authStore'

export function useAuth() {
  const user = useAuthStore((s) => s.user)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const isLoading = useAuthStore((s) => s.isLoading)

  const login = useCallback(async (email: string, password: string) => {
    const r = await loginRequest(email, password)
    useAuthStore.getState().setSession(r.accessToken, r.user)
  }, [])

  const logout = useCallback(async () => {
    try {
      await logoutRequest()
    } finally {
      useAuthStore.getState().clear()
    }
  }, [])

  const refreshToken = useCallback(async () => {
    await refreshSession()
  }, [])

  return { user, isAuthenticated, isLoading, login, logout, refreshToken }
}
