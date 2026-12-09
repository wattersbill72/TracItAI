import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { Alert, Badge, Button, Card, Input, Modal, Table } from '@/components/ui'
import QueryError from '@/components/QueryError'
import { api } from '@/lib/api'
import { useAuthStore } from '@/stores/authStore'

interface AdminUser {
  id: string
  email: string
  name: string
  role: 'admin' | 'user'
  isActive: boolean
  isSystemAccount: boolean
  createdAt: string
  lastLoginAt: string | null
  roundCount: number
}

type Action = { user: AdminUser; change: { isActive?: boolean; role?: 'admin' | 'user' }; label: string }

const fmt = (d: string | null) => (d ? format(new Date(d), 'MMM d, yyyy') : '—')

export default function AdminUsersPage() {
  const qc = useQueryClient()
  const me = useAuthStore((s) => s.user)
  const [search, setSearch] = useState('')
  const [pending, setPending] = useState<Action | null>(null)
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'users'],
    queryFn: () => api.get<{ users: AdminUser[] }>('/api/admin/users'),
    staleTime: 0,
  })
  const mutation = useMutation({
    mutationFn: (a: Action) => api.put(`/api/admin/users/${a.user.id}`, a.change),
    onSuccess: () => {
      setPending(null)
      return qc.invalidateQueries({ queryKey: ['admin', 'users'] })
    },
  })

  const users = data?.users ?? []
  const q = search.trim().toLowerCase()
  const rows = q ? users.filter((u) => u.email.toLowerCase().includes(q) || u.name.toLowerCase().includes(q)) : users

  function blockReason(u: AdminUser): string | null {
    if (u.isSystemAccount) return 'System accounts cannot be deactivated or demoted'
    if (u.id === me?.id) return 'You cannot change your own account'
    return null
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">
        Users <span className="text-base font-normal text-brand-slate-500">({users.length})</span>
      </h1>
      <Input
        label="Search"
        placeholder="Name or email"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="max-w-sm"
      />
      {error && <Card><QueryError error={error} onRetry={() => void refetch()} /></Card>}
      <Table<AdminUser & Record<string, unknown>>
        loading={isLoading}
        emptyMessage={users.length === 0 && !error ? 'No users yet. Send your first invite from the Invites page.' : 'No users match'}
        data={rows as (AdminUser & Record<string, unknown>)[]}
        columns={[
          { key: 'name', label: 'Name' },
          { key: 'email', label: 'Email' },
          {
            key: 'role',
            label: 'Role',
            render: (u) => <Badge variant={u.role === 'admin' ? 'purple' : 'gray'}>{u.role}</Badge>,
          },
          {
            key: 'isActive',
            label: 'Status',
            render: (u) => <Badge variant={u.isActive ? 'green' : 'red'}>{u.isActive ? 'Active' : 'Inactive'}</Badge>,
          },
          { key: 'createdAt', label: 'Joined', render: (u) => fmt(u.createdAt) },
          { key: 'lastLoginAt', label: 'Last login', render: (u) => fmt(u.lastLoginAt) },
          {
            key: 'actions',
            label: 'Actions',
            render: (u) => {
              const blocked = blockReason(u)
              return (
                <div className="flex flex-wrap gap-2">
                  {u.isActive ? (
                    <span title={blocked ?? undefined}>
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={!!blocked}
                        onClick={() => setPending({ user: u, change: { isActive: false }, label: 'Deactivate' })}
                      >
                        Deactivate
                      </Button>
                    </span>
                  ) : (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setPending({ user: u, change: { isActive: true }, label: 'Activate' })}
                    >
                      Activate
                    </Button>
                  )}
                  {u.role === 'user' && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setPending({ user: u, change: { role: 'admin' }, label: 'Promote to admin' })}
                    >
                      Promote to admin
                    </Button>
                  )}
                </div>
              )
            },
          },
        ]}
      />
      <Modal open={!!pending} onClose={() => setPending(null)} title={pending?.label} size="sm">
        {pending && (
          <div className="space-y-4">
            <p className="text-sm">
              {pending.label}: <strong>{pending.user.name}</strong> ({pending.user.email})?
            </p>
            {mutation.isError && <Alert variant="error">Action failed.</Alert>}
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setPending(null)}>
                Cancel
              </Button>
              <Button
                variant={pending.change.isActive === false ? 'danger' : 'primary'}
                loading={mutation.isPending}
                onClick={() => mutation.mutate(pending)}
              >
                Confirm
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
