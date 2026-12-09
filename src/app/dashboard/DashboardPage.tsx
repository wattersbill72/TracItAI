import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { format } from 'date-fns'
import { BarChart3, CalendarX, Plus, Upload } from 'lucide-react'
import { Alert, Badge, Card, EmptyState, Table } from '@/components/ui'
import QueryError from '@/components/QueryError'
import { api } from '@/lib/api'
import { useAuth } from '@/hooks/useAuth'

interface DashboardData {
  pendingClipReviews?: number
  recentSessions: { id: string; date: string; type: 'round' | 'range' | 'short_game'; course: string | null; score: number | null }[]
  stats: { firPct: number | null; girPct: number | null; avgScore: number | null; roundsThisMonth: number }
}

const ACTIONS = [
  { to: '/rounds/new', label: 'New Round', icon: Plus },
  { to: '/import', label: 'Import Clips', icon: Upload },
  { to: '/trends', label: 'View Trends', icon: BarChart3 },
]

const TYPE_LABEL = { round: 'Round', range: 'Range', short_game: 'Short game' } as const
const viewPath = (s: DashboardData['recentSessions'][number]) =>
  s.type === 'round' ? `/rounds/${s.id}` : s.type === 'range' ? `/range/${s.id}` : `/short-game/${s.id}`

export default function DashboardPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api.get<DashboardData>('/api/dashboard'),
    staleTime: 60_000,
  })
  const sessions = data?.recentSessions ?? []
  const stats = data?.stats
  const statCards: [string, string][] = stats
    ? [
        ['FIR%', stats.firPct === null ? '—' : `${stats.firPct}%`],
        ['GIR%', stats.girPct === null ? '—' : `${stats.girPct}%`],
        ['Avg score', stats.avgScore === null ? '—' : String(stats.avgScore)],
        ['Rounds this month', String(stats.roundsThisMonth)],
      ]
    : []

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Welcome back, {user?.name}</h1>
        <p className="text-sm text-brand-slate-500">{format(new Date(), 'EEEE, MMMM d')}</p>
      </div>

      {isError && <Card><QueryError error={error} onRetry={() => void refetch()} /></Card>}

      {(data?.pendingClipReviews ?? 0) > 0 && (
        <Alert variant="warning">
          {data?.pendingClipReviews} video clip{data?.pendingClipReviews === 1 ? '' : 's'} need a quick check. <Link to="/import" className="underline">Review them</Link>
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        {ACTIONS.map(({ to, label, icon: Icon }) => (
          <Link key={to} to={to} className="focus-visible:outline-2 focus-visible:outline-brand-green-500">
            <Card hover className="flex items-center gap-3">
              <Icon className="h-6 w-6 text-brand-green-500" aria-hidden />
              <span className="font-medium">{label}</span>
            </Card>
          </Link>
        ))}
      </div>

      {sessions.length > 0 && statCards.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {statCards.map(([label, value]) => (
            <Card key={label}>
              <p className="text-sm text-brand-slate-500">{label}</p>
              <p className="mt-1 text-3xl font-bold">{value}</p>
            </Card>
          ))}
        </div>
      )}

      <section>
        <h2 className="mb-3 text-lg font-semibold">Recent sessions</h2>
        {!isLoading && !isError && sessions.length === 0 ? (
          <Card>
            <EmptyState
              icon={<CalendarX />}
              title="No rounds yet"
              description="Start a round or import clips and your sessions will show up here."
              action={{ label: 'Create your first round', onClick: () => navigate('/rounds/new') }}
            />
          </Card>
        ) : isError ? null : (
          <Table<DashboardData['recentSessions'][number] & Record<string, unknown>>
            loading={isLoading}
            data={sessions as (DashboardData['recentSessions'][number] & Record<string, unknown>)[]}
            columns={[
              { key: 'date', label: 'Date', render: (s) => format(new Date(`${s.date}T00:00:00`), 'MMM d, yyyy') },
              { key: 'course', label: 'Course', render: (s) => s.course ?? '—' },
              { key: 'type', label: 'Type', render: (s) => <Badge>{TYPE_LABEL[s.type]}</Badge> },
              { key: 'score', label: 'Score', render: (s) => s.score ?? '—' },
              {
                key: 'actions',
                label: 'Actions',
                render: (s) => (
                  <Link to={viewPath(s)} className="text-brand-green-600 hover:underline">
                    View
                  </Link>
                ),
              },
            ]}
          />
        )}
      </section>
    </div>
  )
}
