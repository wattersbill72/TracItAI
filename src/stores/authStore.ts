import { create } from 'zustand'

export interface AuthUser {
  id: string
  name: string
  email: string
  role: string
}

interface AuthState {
  /** Held in memory only; the refresh cookie restores it after a reload. */
  accessToken: string | null
  user: AuthUser | null
  setSession: (accessToken: string, user?: AuthUser | null) => void
  clear: () => void
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  user: null,
  setSession: (accessToken, user) => set((s) => ({ accessToken, user: user ?? s.user })),
  clear: () => set({ accessToken: null, user: null }),
}))
