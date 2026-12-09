import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowDown, ArrowRight, ArrowUp, BarChart3, X } from 'lucide-react'
import { Alert, Badge, Button, Card, EmptyState, Skeleton } from '@/components/ui'
import { tagLabel } from '@/lib/tags'
import { cn } from '@/lib/utils'
import { trendsApi, type ClubStat, type PatternCard, type TrendFilter, type TrendRange, type TrendSummary } from '@/lib/trendsApi'
import { TTL } from '@/lib/queryTtl'

const PullReleaseChart = lazy(() => import('./TrendsCharts').then((m) => ({ default: m.PullReleaseChart })))
const SgTrendChart = lazy(() => import('./TrendsCharts').then((m) => ({ default: m.SgTrendChart })))

const RANGES: { id: TrendRange; label: string }[] = [
  { id: '7', label: '7d' },
  { id: '30', label: '30d' },
  { id: '90', label: '90d' },
  { id: 'season', label: 'Season' },
]
const MIN_ROUNDS = 3
const DAY = 86_400_000

/** One KPI: value, and how it moved against the previous equal-length window. */
function Kpi({ label, value, unit = '', now, before, lowerIsBetter = false, stable }: { label: string; value: number | null; unit?: string; now: number | null; before: number | null | undefined; lowerIsBetter?: boolean; stable: number }) {
  let trend: { text: string; tone: 'good' | 'bad' | 'flat'; Icon: typeof ArrowUp } | null = null
  if (now !== null && before != null) {
    const d = now - before
    if (Math.abs(d) < stable) trend = { text: 'stable', tone: 'flat', Icon: ArrowRight }
    else {
      const better = lowerIsBetter ? d < 0 : d > 0
      const text = lowerIsBetter ? (better ? 'improving' : 'worsening') : `${d > 0 ? '+' : ''}${Math.round(d * 10) / 10}${unit === '%' ? ' pts' : ''}`
      trend = { text, tone: better ? 'good' : 'bad', Icon: d > 0 ? ArrowUp : ArrowDown }
    }
  }
  const tones = { good: 'text-brand-green-600', bad: 'text-red-600', flat: 'text-brand-slate-500' }
  return (
    <Card>
      <p className="text-sm text-brand-slate-500">{label}</p>
      <p className="mt-1 text-3xl font-bold">{value === null ? '—' : `${value}${unit}`}</p>
      <p className={cn('mt-1 flex items-center gap-1 text-sm', trend ? tones[trend.tone] : 'text-brand-slate-500')}>
        {trend ? (
          <>
            <trend.Icon className="h-4 w-4" aria-hidden /> {trend.text}
          </>
        ) : (
          'no prior period'
        )}
      </p>
    </Card>
  )
}

const SEVERITY = {
  alert: { label: 'Alert', bar: 'border-l-red-500', badge: 'red' },
  insight: { label: 'Insight', bar: 'border-l-brand-green-500', badge: 'green' },
  info: { label: 'Info', bar: 'border-l-blue-500', badge: 'blue' },
} as const

function PatternCards({ patterns, onDismiss, dismissing }: { patterns: PatternCard[]; onDismiss: (id: string) => void; dismissing: boolean }) {
  return (
    <div className="space-y-3">
      {patterns.map((p) => {
        const s = SEVERITY[p.severity]
        return (
          <Card key={p.id} className={cn('border-l-4', s.bar)}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <Badge variant={s.badge}>{s.label}</Badge>
                <h3 className="font-semibold">{p.title}</h3>
              </div>
              {p.metricValue !== null && p.metricLabel && <Badge variant="gray">{p.metricLabel}: {metric(p)}</Badge>}
            </div>
            <p className="mt-2 text-sm text-brand-slate-700 dark:text-brand-slate-100">{p.description}</p>
            <button type="button" disabled={dismissing} onClick={() => onDismiss(p.id)} className="mt-3 min-h-11 text-sm text-brand-slate-500 underline hover:text-brand-slate-900 dark:hover:text-white sm:min-h-0">
              Dismiss for 30 days
            </button>
          </Card>
        )
      })}
    </div>
  )
}

function metric(p: PatternCard): string {
  const v = p.metricValue as number
  return p.insightType === 'cause_effect' || p.insightType === 'club_outlier' ? `${Math.round(v * 100)}%` : p.insightType === 'mental_gap' ? `${v.toFixed(2)} SG` : `${Math.round(v * 100)} pts`
}

function Bar({ pct, tone }: { pct: number; tone: 'green' | 'amber' | 'red' }) {
  const color = { green: 'bg-brand-green-500', amber: 'bg-amber-500', red: 'bg-red-500' }[tone]
  return (
    <div className="h-2.5 w-full rounded bg-brand-slate-100 dark:bg-brand-slate-700">
      <div className={cn('h-2.5 rounded', color)} style={{ width: `${Math.min(100, Math.max(2, pct))}%` }} />
    </div>
  )
}

function TagButton({ tag, onPick }: { tag: string; onPick: (t: string) => void }) {
  return (
    <button type="button" onClick={() => onPick(tag)} title={`Filter trends to ${tagLabel(tag)} shots`} className="min-h-11 rounded px-1 text-left underline decoration-dotted underline-offset-2 hover:text-brand-green-600 sm:min-h-0">
      {tagLabel(tag)}
    </button>
  )
}

function ClubTable({ clubs, selected, onPickTag }: { clubs: ClubStat[]; selected?: string; onPickTag: (t: string) => void }) {
  const max = Math.max(0.01, ...clubs.map((c) => c.pullRate))
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[520px] text-sm">
        <thead className="text-left text-brand-slate-500">
          <tr>
            <th className="py-2 pr-3 font-medium">Club</th>
            <th className="py-2 pr-3 font-medium">Pull rate</th>
            <th className="py-2 pr-3 font-medium">Shots</th>
            <th className="py-2 font-medium">Top co-tag</th>
          </tr>
        </thead>
        <tbody>
          {clubs.map((c) => (
            <tr key={c.club} className={cn('border-t border-brand-slate-100 dark:border-brand-slate-700', selected === c.club && 'bg-brand-green-50 dark:bg-brand-green-900/30')}>
              <td className="py-2 pr-3 font-medium">{c.club}</td>
              <td className="py-2 pr-3">
                <div className="flex items-center gap-2">
                  <div className="w-32"><Bar pct={(c.pullRate / max) * 100} tone={c.pullRate >= 0.4 ? 'red' : c.pullRate >= 0.25 ? 'amber' : 'green'} /></div>
                  <span className="tabular-nums">{Math.round(c.pullRate * 100)}%</span>
                </div>
              </td>
              <td className="py-2 pr-3 tabular-nums">{c.shots}</td>
              <td className="py-2">{c.topTag ? <TagButton tag={c.topTag} onPick={onPickTag} /> : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ChartBox({ title, loading, empty, children }: { title: string; loading: boolean; empty: boolean; children: React.ReactNode }) {
  return (
    <Card>
      <h2 className="mb-3 font-semibold">{title}</h2>
      {loading ? <Skeleton className="h-[220px]" /> : empty ? <p className="py-10 text-center text-sm text-brand-slate-500">No data for this selection.</p> : <Suspense fallback={<Skeleton className="h-[220px]" />}>{children}</Suspense>}
    </Card>
  )
}

export default function TrendsPage() {
  const [range, setRange] = useState<TrendRange>('90')
  const [filter, setFilter] = useState<TrendFilter>({})
  const [compact, setCompact] = useState(() => typeof window !== 'undefined' && window.innerWidth < 640)
  const qc = useQueryClient()
  const generated = useRef(false)

  useEffect(() => {
    const onResize = () => setCompact(window.innerWidth < 640)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const summary = useQuery({ queryKey: ['trends', 'summary', range, filter], queryFn: () => trendsApi.summary(range, filter), staleTime: TTL.trends })
  const enabled = (summary.data?.allTimeRounds ?? 0) >= MIN_ROUNDS
  const gated = { enabled, staleTime: TTL.trends }
  const pull = useQuery({ queryKey: ['trends', 'attr', 'pull', range, filter], queryFn: () => trendsApi.attribute('pull', range, filter), ...gated })
  const release = useQuery({ queryKey: ['trends', 'attr', 'early_release', range, filter], queryFn: () => trendsApi.attribute('early_release', range, filter), ...gated })
  const sg = useQuery({ queryKey: ['trends', 'sg', range, filter], queryFn: () => trendsApi.sgTrend(range, filter), ...gated })
  const clubs = useQuery({ queryKey: ['trends', 'clubs', range, filter.tag], queryFn: () => trendsApi.byClub(range, filter), ...gated })
  const corr = useQuery({ queryKey: ['trends', 'corr'], queryFn: trendsApi.correlations, ...gated })
  const patterns = useQuery({ queryKey: ['trends', 'patterns'], queryFn: trendsApi.patterns, enabled })
  const generate = useMutation({ mutationFn: trendsApi.generate, onSuccess: () => qc.invalidateQueries({ queryKey: ['trends', 'patterns'] }) })
  const dismiss = useMutation({ mutationFn: trendsApi.dismiss, onSuccess: () => qc.invalidateQueries({ queryKey: ['trends', 'patterns'] }) })

  // Recompute cards on demand when none exist or they are over a day old; once per visit.
  useEffect(() => {
    if (!patterns.data || generated.current) return
    const at = patterns.data.generatedAt ? new Date(patterns.data.generatedAt).getTime() : 0
    if (Date.now() - at > DAY) {
      generated.current = true
      generate.mutate()
    }
  }, [patterns.data, generate])

  // Club options come from the unfiltered club list so the dropdown never collapses to one entry.
  const clubOptions = useQuery({ queryKey: ['trends', 'clubs', range, undefined], queryFn: () => trendsApi.byClub(range, {}), ...gated }).data ?? []
  const s: TrendSummary | undefined = summary.data
  const pickTag = (tag: string) => setFilter((f) => ({ ...f, tag }))
  const hasFilter = Boolean(filter.club || filter.tag)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-baseline gap-4">
          <h1 className="text-2xl font-bold">Trends</h1>
          <Link to="/compare" className="text-sm underline">Range vs course</Link>
        </div>
        <div className={cn('flex flex-wrap items-center gap-2', !enabled && s && 'pointer-events-none opacity-50')} title={!enabled && s ? `Log ${MIN_ROUNDS} rounds to unlock trends` : undefined}>
          <div role="group" aria-label="Date range" className="inline-flex overflow-hidden rounded-lg border border-brand-slate-100 dark:border-brand-slate-700">
            {RANGES.map((r) => (
              <button key={r.id} type="button" aria-pressed={range === r.id} onClick={() => setRange(r.id)} className={cn('min-h-11 px-3 text-sm sm:min-h-9', range === r.id ? 'bg-brand-green-500 text-white' : 'hover:bg-brand-slate-50 dark:hover:bg-brand-slate-700')}>
                {r.label}
              </button>
            ))}
          </div>
          <select aria-label="Club filter" value={filter.club ?? ''} onChange={(e) => setFilter((f) => ({ ...f, club: e.target.value || undefined }))} className="min-h-11 rounded-lg border border-brand-slate-100 bg-white px-2 text-base dark:border-brand-slate-700 dark:bg-brand-slate-900 sm:min-h-9 sm:text-sm">
            <option value="">All clubs</option>
            {clubOptions.map((c) => <option key={c.club} value={c.club}>{c.club}</option>)}
          </select>
        </div>
      </div>

      {hasFilter && (
        <div className="flex flex-wrap items-center gap-2" aria-label="Active filters">
          {filter.club && <FilterPill label={`Club: ${filter.club}`} onClear={() => setFilter((f) => ({ ...f, club: undefined }))} />}
          {filter.tag && <FilterPill label={`Tag: ${tagLabel(filter.tag)}`} onClear={() => setFilter((f) => ({ ...f, tag: undefined }))} />}
          <button type="button" onClick={() => setFilter({})} className="text-sm text-brand-slate-500 underline">Clear all</button>
        </div>
      )}

      {summary.isError && <Alert variant="error" title="Could not load trends">Check your connection and try again. <Button size="sm" variant="secondary" className="ml-2" onClick={() => summary.refetch()}>Retry</Button></Alert>}

      {summary.isLoading && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}</div>
      )}

      {s && !enabled && (
        <Card>
          <EmptyState icon={<BarChart3 />} title="Trends unlock after 3 rounds" description={`You have ${s.allTimeRounds} so far. Patterns need enough rounds to mean something.`} />
          <div className="pb-6 text-center"><Link to="/rounds/new"><Button>Start a round</Button></Link></div>
        </Card>
      )}

      {s && enabled && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi label="Pull rate" value={s.pullRate} unit="%" now={s.pullRate} before={s.previous?.pullRate} lowerIsBetter stable={2} />
            <Kpi label="FIR%" value={s.firPct} unit="%" now={s.firPct} before={s.previous?.firPct} stable={2} />
            <Kpi label="GIR%" value={s.girPct} unit="%" now={s.girPct} before={s.previous?.girPct} stable={2} />
            <Kpi label="Avg score" value={s.avgScore} now={s.avgScore} before={s.previous?.avgScore} lowerIsBetter stable={1} />
          </div>
          {hasFilter && <p className="-mt-3 text-xs text-brand-slate-500">With a filter on, scoring stats cover only holes where a matching shot was hit, and average score is hidden.</p>}

          <div className="grid gap-4 lg:grid-cols-2">
            <ChartBox title="Pull rate and early release" loading={pull.isLoading || release.isLoading} empty={!pull.data?.length && !release.data?.length}>
              <PullReleaseChart pull={pull.data ?? []} release={release.data ?? []} compact={compact} />
            </ChartBox>
            <ChartBox title="Strokes gained by category" loading={sg.isLoading} empty={!sg.data?.length}>
              <SgTrendChart data={sg.data ?? []} compact={compact} />
            </ChartBox>
          </div>

          <section aria-labelledby="patterns-h">
            <h2 id="patterns-h" className="mb-3 text-lg font-semibold">Coaching patterns</h2>
            {patterns.isLoading ? <Skeleton className="h-24" /> : patterns.data?.patterns.length ? (
              <PatternCards patterns={patterns.data.patterns} onDismiss={(id) => dismiss.mutate(id)} dismissing={dismiss.isPending} />
            ) : (
              <Card><p className="text-sm text-brand-slate-500">No patterns yet. They appear once you have about 15 tagged shots; confirm tags on the shot pages to feed this.</p></Card>
            )}
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <h2 className="mb-3 font-semibold">Club breakdown</h2>
              {clubs.isLoading ? <Skeleton className="h-40" /> : clubs.data?.length ? <ClubTable clubs={clubs.data} selected={filter.club} onPickTag={pickTag} /> : <p className="py-6 text-center text-sm text-brand-slate-500">No club data in this range.</p>}
            </Card>
            <Card>
              <h2 className="mb-3 font-semibold">Root cause correlations</h2>
              {corr.isLoading ? <Skeleton className="h-40" /> : corr.data?.length ? (
                <ul className="space-y-3">
                  {corr.data.slice(0, 8).map((c) => (
                    <li key={`${c.cause}-${c.effect}`} className="text-sm">
                      <div className="mb-1 flex flex-wrap justify-between gap-x-2">
                        <span><TagButton tag={c.cause} onPick={pickTag} /> → <TagButton tag={c.effect} onPick={pickTag} /></span>
                        <span className="tabular-nums">{Math.round(c.correlation * 100)}%</span>
                      </div>
                      <Bar pct={c.correlation * 100} tone={c.correlation >= 0.6 ? 'green' : 'amber'} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-6 text-center text-sm text-brand-slate-500">Correlations need 20 shots with confirmed tags.</p>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  )
}

function FilterPill({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-brand-green-50 py-1 pl-3 pr-1 text-sm text-brand-green-700 dark:bg-brand-green-900 dark:text-brand-green-100">
      {label}
      <button type="button" aria-label={`Remove filter ${label}`} onClick={onClear} className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-brand-green-100 dark:hover:bg-brand-green-700">
        <X className="h-4 w-4" />
      </button>
    </span>
  )
}
