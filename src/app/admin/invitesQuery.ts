import { api } from '@/lib/api'

export interface InviteRow {
  id: string
  email: string
  createdAt: string
  expiresAt: string
  usedAt: string | null
  status: 'pending' | 'used' | 'expired'
}

export const invitesQuery = {
  queryKey: ['admin', 'invites'],
  queryFn: () => api.get<{ invites: InviteRow[] }>('/api/admin/invites'),
  staleTime: 0,
}
