import { Suspense, lazy, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { format } from 'date-fns'
import { Alert, Badge, Card, Skeleton, Table, Tabs } from '@/components/ui'
import { api } from '@/lib/api'
import type { Point } from './TelemetryCharts'

const Charts = {
  Dau: lazy(() => import('./TelemetryCharts').then((m) => ({ default: m.DauChart }))),
  Rounds: lazy(() => import('./TelemetryCharts').then((m) => ({ default: m.RoundsChart }))),
  Cv: lazy(() => import('./TelemetryCharts').then((m) => ({ default: m.CvDonut }))),
}

interface Telemetry {
  summary: { totalUsers: number; activeThisWeek: number; roundsImported: number; waitlistSize: number }
  dau: Point[]
  roundsPerDay: Point[]
  cvJobStats: { completed: number; failed: number }
  topErrors: { path: string | null; code: string | null; count: number }[]
  recentErrors: { path: string | null; code: string | null; createdAt: string }[]
}

const RANGES = [
  { id: '7', label: 'Last 7 days' },
  { id: '30', label: 'Last 30 days' },
  { id: '90', label: 'Last 90 days' },
]

function ChartCard({ title, loading, children }: { title: string; loading: boolean; children: React.ReactNode }) {
  return (
    <Card>
      <h2 className="mb-3 font-semibold">{title}</h2>
      {loading ? <Skeleton className="h-[220px]" /> : <Suspense fallback={<Skeleton className="h-[220px]" />}>{children}</Suspense>}
    </Card>
  )
}

export default function AdminTelemetryPage() {
  const [range, setRange] = useState('30')
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'telemetry', range],
    queryFn: () => api.get<Telemetry>(`/api/admin/telemetry?range=${range}`),
    staleTime: 0,
    refetchInterval: 60_000,
  })
  const arccos = useQuery({ queryKey: ['admin', 'arccos'], queryFn: () => api.get<{ enabled: boolean; status: string }>('/api/admin/arccos'), staleTime: 5 * 60_000 })
  const s = data?.summary
  const cards: [string, number | undefined][] = [
    ['Total users', s?.totalUsers],
    ['Active this week', s?.activeThisWeek],
    ['Rounds imported', s?.roundsImported],
    ['Waitlist size', s?.waitlistSize],
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Telemetry</h1>
        <Tabs tabs={RANGES} active={range} onChange={setRange} className="border-0" />
      </div>
      {error && <Alert variant="error">Could not load telemetry.</Alert>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(([label, value]) => (
          <Card key={label}>
            <p className="text-sm text-brand-slate-500">{label}</p>
            {isLoading ? <Skeleton className="mt-2 h-8 w-16" /> : <p className="mt-1 text-3xl font-bold">{value ?? 0}</p>}
          </Card>
        ))}
      </div>

      <Card>
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="font-medium">Arccos integration</p>
            <p className="text-sm text-brand-slate-500">Strokes gained currently comes from the built-in calculation or manual entry.</p>
          </div>
          {arccos.isLoading ? <Skeleton className="h-6 w-32" /> : <Badge variant={arccos.data?.enabled ? 'green' : 'amber'}>{arccos.data?.status ?? 'Status unavailable'}</Badge>}
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Daily active users" loading={isLoading}>
          <Charts.Dau data={data?.dau ?? []} />
        </ChartCard>
        <ChartCard title="Rounds imported per day" loading={isLoading}>
          <Charts.Rounds data={data?.roundsPerDay ?? []} />
        </ChartCard>
        <ChartCard title="CV job success rate (30 days)" loading={isLoading}>
          <Charts.Cv completed={data?.cvJobStats.completed ?? 0} failed={data?.cvJobStats.failed ?? 0} />
        </ChartCard>
        <Card>
          <h2 className="mb-3 font-semibold">Top API errors (30 days)</h2>
          <Table<Telemetry['topErrors'][number] & Record<string, unknown>>
            loading={isLoading}
            emptyMessage="No errors recorded"
            data={(data?.topErrors ?? []) as (Telemetry['topErrors'][number] & Record<string, unknown>)[]}
            columns={[
              { key: 'path', label: 'Path', render: (e) => e.path ?? '—' },
              { key: 'code', label: 'Code', render: (e) => e.code ?? '—' },
              { key: 'count', label: 'Count' },
            ]}
          />
        </Card>
      </div>

      <Card>
        <h2 className="mb-3 font-semibold">Recent errors (last 50)</h2>
        <Table<Telemetry['recentErrors'][number] & Record<string, unknown>>
          loading={isLoading}
          emptyMessage="No errors recorded"
          data={(data?.recentErrors ?? []) as (Telemetry['recentErrors'][number] & Record<string, unknown>)[]}
          columns={[
            { key: 'path', label: 'Path', render: (e) => e.path ?? '—' },
            { key: 'code', label: 'Code', render: (e) => e.code ?? '—' },
            { key: 'createdAt', label: 'Time', render: (e) => format(new Date(e.createdAt), 'MMM d, h:mm:ss a') },
          ]}
        />
      </Card>
    </div>
  )
}
