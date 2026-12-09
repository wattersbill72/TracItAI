import { create } from 'zustand'

export interface AuthUser {
  id: string
  name: string
  email: string
  role: string
}

interface AuthState {
  /** Held in memory only; the httpOnly refresh cookie restores it after a reload. */
  accessToken: string | null
  user: AuthUser | null
  isAuthenticated: boolean
  /** True until the first refresh attempt on app load settles. */
  isLoading: boolean
  setSession: (accessToken: string, user?: AuthUser | null) => void
  setUser: (user: AuthUser) => void
  clear: () => void
  finishLoading: () => void
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  user: null,
  isAuthenticated: false,
  isLoading: true,
  setSession: (accessToken, user) =>
    set((s) => ({ accessToken, user: user ?? s.user, isAuthenticated: true })),
  setUser: (user) => set({ user }),
  clear: () => set({ accessToken: null, user: null, isAuthenticated: false }),
  finishLoading: () => set({ isLoading: false }),
}))
