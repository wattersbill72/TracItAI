import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { Alert, Badge, Button, Card, Table } from '@/components/ui'
import QueryError from '@/components/QueryError'
import { ApiError, api } from '@/lib/api'

interface Entry {
  id: string
  email: string
  name: string | null
  message: string | null
  status: 'pending' | 'invited' | 'rejected'
  createdAt: string
  actionedAt: string | null
}

const variant = { pending: 'amber', invited: 'green', rejected: 'gray' } as const

export default function AdminWaitlistPage() {
  const qc = useQueryClient()
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'waitlist'],
    queryFn: () => api.get<{ entries: Entry[] }>('/api/admin/waitlist'),
    staleTime: 0,
  })
  const act = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'invite' | 'reject' }) =>
      api.post(`/api/admin/waitlist/${id}/${action}`),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'waitlist'] })
      void qc.invalidateQueries({ queryKey: ['admin', 'invites'] })
    },
  })
  const entries = data?.entries ?? []

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Waitlist</h1>
      {error && <Card><QueryError error={error} onRetry={() => void refetch()} /></Card>}
      {act.isError && (
        <Alert variant="error">{act.error instanceof ApiError ? act.error.message : 'Action failed.'}</Alert>
      )}
      <Table<Entry & Record<string, unknown>>
        loading={isLoading}
        emptyMessage="No waitlist entries"
        data={entries as (Entry & Record<string, unknown>)[]}
        columns={[
          { key: 'name', label: 'Name', render: (e) => e.name ?? '—' },
          { key: 'email', label: 'Email' },
          { key: 'message', label: 'Message', render: (e) => <span className="line-clamp-2 max-w-xs">{e.message ?? '—'}</span> },
          { key: 'status', label: 'Status', render: (e) => <Badge variant={variant[e.status]}>{e.status}</Badge> },
          { key: 'createdAt', label: 'Joined', render: (e) => format(new Date(e.createdAt), 'MMM d, yyyy') },
          {
            key: 'actions',
            label: 'Actions',
            render: (e) =>
              e.status === 'pending' ? (
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    loading={act.isPending && act.variables?.id === e.id && act.variables.action === 'invite'}
                    disabled={act.isPending}
                    onClick={() => act.mutate({ id: e.id, action: 'invite' })}
                  >
                    Invite
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={act.isPending}
                    onClick={() => act.mutate({ id: e.id, action: 'reject' })}
                  >
                    Reject
                  </Button>
                </div>
              ) : null,
          },
        ]}
      />
    </div>
  )
}
