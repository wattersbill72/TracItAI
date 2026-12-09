import { Link, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle } from 'lucide-react'
import { Alert, Button, Card, EmptyState, Skeleton } from '@/components/ui'
import { tagLabel } from '@/lib/tags'
import { compareApi, type ClubComparison } from '@/lib/trendsApi'
import { cn } from '@/lib/utils'
import { TTL } from '@/lib/queryTtl'

const MIN = 5
const pct = (n: number) => `${Math.round(n * 100)}%`

function Row({ label, range, course, gap }: { label: string; range: string; course: string; gap?: boolean }) {
  return (
    <tr className="border-t border-brand-slate-100 dark:border-brand-slate-700">
      <th scope="row" className="py-3 pr-3 text-left font-medium">{label}</th>
      <td className="py-3 pr-3 tabular-nums">{range}</td>
      <td className={cn('py-3 pr-3 tabular-nums', gap && 'font-semibold text-red-600')}>{course}</td>
      <td className="py-3 text-sm text-red-600">{gap && <span className="inline-flex items-center gap-1"><AlertTriangle className="h-4 w-4" aria-hidden /> Large gap</span>}</td>
    </tr>
  )
}

function Table({ c }: { c: ClubComparison }) {
  const has = (m: 'pull' | 'early_release') => c.gaps.some((g) => g.metric === m)
  return (
    <Card>
      <h2 className="mb-2 text-lg font-semibold">{c.club}: range vs on-course</h2>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] text-sm">
          <thead className="text-left text-brand-slate-500">
            <tr><th className="py-2 pr-3 font-medium"> </th><th className="py-2 pr-3 font-medium">Range ({c.range.shots})</th><th className="py-2 pr-3 font-medium">On-course ({c.course.shots})</th><th /></tr>
          </thead>
          <tbody>
            <Row label="Pull rate" range={pct(c.range.pullRate)} course={pct(c.course.pullRate)} gap={has('pull')} />
            <Row label="Early release" range={pct(c.range.earlyReleaseRate)} course={pct(c.course.earlyReleaseRate)} gap={has('early_release')} />
            <Row label="Avg distance" range={c.range.avgDistance ? `${c.range.avgDistance} yds` : '—'} course={c.course.avgDistance ? `${c.course.avgDistance} yds` : '—'} />
            <Row label="Top tag" range={c.range.topTag ? tagLabel(c.range.topTag) : '—'} course={c.course.topTag ? tagLabel(c.course.topTag) : '—'} />
          </tbody>
        </table>
      </div>
      {c.gaps.length > 0 && (
        <Alert variant="warning" className="mt-4" title={`Your ${c.club} mechanics break down on the course`}>
          A gap this size usually points to a pressure or pre-shot routine issue. Work on the routine before the swing.
        </Alert>
      )}
    </Card>
  )
}

export default function ComparePage() {
  const [params, setParams] = useSearchParams()
  const q = useQuery({ queryKey: ['compare'], queryFn: compareApi.clubs, staleTime: TTL.trends })
  if (q.isLoading) return <Skeleton className="h-64" />
  if (q.isError) return <Alert variant="error" title="Could not load the comparison"><Button size="sm" variant="secondary" onClick={() => q.refetch()}>Retry</Button></Alert>
  const clubs = q.data ?? []
  if (!clubs.length)
    return (
      <Card>
        <EmptyState title="Nothing to compare yet" description="Pick a club you have hit both at the range and on the course." />
        <p className="pb-6 text-center text-sm"><Link to="/range" className="underline">Start a range session</Link></p>
      </Card>
    )
  const club = params.get('club') ?? clubs[0].club
  const c = clubs.find((x) => x.club === club) ?? clubs[0]
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Range vs course</h1>
        <select aria-label="Club" value={c.club} onChange={(e) => setParams({ club: e.target.value })} className="min-h-11 rounded-lg border border-brand-slate-100 bg-white px-2 text-base dark:border-brand-slate-700 dark:bg-brand-slate-900 sm:min-h-9 sm:text-sm">
          {clubs.map((x) => <option key={x.club} value={x.club}>{x.club}</option>)}
        </select>
      </div>
      {c.enough ? (
        <Table c={c} />
      ) : (
        <Card>
          <EmptyState
            title={`Not enough ${c.club} shots yet`}
            description={`The comparison needs ${MIN} shots in each setting. You have ${c.range.shots} on the range and ${c.course.shots} on the course.`}
          />
        </Card>
      )}
    </div>
  )
}
