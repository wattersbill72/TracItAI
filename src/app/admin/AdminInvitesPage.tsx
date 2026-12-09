import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { Alert, Badge, Button, Card, Input, Table } from '@/components/ui'
import QueryError from '@/components/QueryError'
import { ApiError, api } from '@/lib/api'
import { invitesQuery, type InviteRow } from './invitesQuery'

const variant = { pending: 'amber', used: 'green', expired: 'gray' } as const
const fmt = (d: string) => format(new Date(d), 'MMM d, yyyy h:mm a')

export default function AdminInvitesPage() {
  const qc = useQueryClient()
  const [email, setEmail] = useState('')
  const { data, isLoading, error, refetch } = useQuery(invitesQuery)
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin', 'invites'] })
  const send = useMutation({
    mutationFn: () => api.post('/api/admin/invites', { email }),
    onSuccess: () => setEmail(''),
    onSettled: refresh,
  })
  const resend = useMutation({
    mutationFn: (id: string) => api.post(`/api/admin/invites/${id}/resend`),
    onSettled: refresh,
  })
  const failure = [send, resend].find((m) => m.isError)?.error
  const invites = data?.invites ?? []

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Invites</h1>
      <Card>
        <form
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
          onSubmit={(e) => {
            e.preventDefault()
            send.mutate()
          }}
        >
          <Input
            label="Send an invite"
            type="email"
            required
            placeholder="email@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="sm:w-80"
          />
          <Button type="submit" loading={send.isPending}>
            Send invite
          </Button>
        </form>
      </Card>
      {error && <Card><QueryError error={error} onRetry={() => void refetch()} /></Card>}
      {failure && <Alert variant="error">{failure instanceof ApiError ? failure.message : 'Something went wrong.'}</Alert>}
      <Table<InviteRow & Record<string, unknown>>
        loading={isLoading}
        emptyMessage="No invites sent yet"
        data={invites as (InviteRow & Record<string, unknown>)[]}
        columns={[
          { key: 'email', label: 'Email' },
          { key: 'createdAt', label: 'Sent', render: (i) => fmt(i.createdAt) },
          { key: 'expiresAt', label: 'Expires', render: (i) => fmt(i.expiresAt) },
          { key: 'status', label: 'Status', render: (i) => <Badge variant={variant[i.status]}>{i.status}</Badge> },
          {
            key: 'actions',
            label: 'Actions',
            render: (i) =>
              i.status !== 'used' ? (
                <Button
                  size="sm"
                  variant={i.status === 'expired' ? 'primary' : 'ghost'}
                  loading={resend.isPending && resend.variables === i.id}
                  disabled={resend.isPending}
                  onClick={() => resend.mutate(i.id)}
                >
                  Resend
                </Button>
              ) : null,
          },
        ]}
      />
    </div>
  )
}
