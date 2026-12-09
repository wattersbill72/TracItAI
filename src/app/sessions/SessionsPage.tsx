import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { format, parseISO } from 'date-fns'
import { CalendarDays, ChevronLeft, ChevronRight, Dumbbell, Flag, Target, Trash2 } from 'lucide-react'
import { Alert, Button, Card, EmptyState, Modal, Skeleton } from '@/components/ui'
import { deleteSession, listSessions, type SessionListItem } from '@/lib/practiceApi'
import { cn } from '@/lib/utils'
import { TTL } from '@/lib/queryTtl'

type TypeFilter = 'all' | 'round' | 'range' | 'short_game'
const FILTERS: { id: TypeFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'round', label: 'Rounds' },
  { id: 'range', label: 'Range' },
  { id: 'short_game', label: 'Short game' },
]
const ICON = { round: Flag, range: Dumbbell, short_game: Target } as const
const LABEL = { round: 'Round', range: 'Range', short_game: 'Short' } as const
const viewPath = (s: SessionListItem) => (s.type === 'round' ? `/rounds/${s.id}` : s.type === 'range' ? `/range/${s.id}` : `/short-game/${s.id}`)
const subject = (s: SessionListItem) => (s.type === 'round' ? [s.courseName, s.teeUsed].filter(Boolean).join(' · ') || 'Round' : s.intention || 'No focus set')

export default function SessionsPage({ initialType = 'all' }: { initialType?: TypeFilter }) {
  const qc = useQueryClient()
  const [type, setType] = useState<TypeFilter>(initialType)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const [toDelete, setToDelete] = useState<SessionListItem | null>(null)

  const params: Record<string, string> = { type, page: String(page) }
  if (from) params.from = from
  if (to) params.to = to
  const list = useQuery({ queryKey: ['sessions', 'history', type, from, to, page], queryFn: () => listSessions(params), placeholderData: (prev) => prev, staleTime: TTL.sessionList })
  const del = useMutation({
    mutationFn: (id: string) => deleteSession(id),
    onSuccess: () => {
      setToDelete(null)
      void qc.invalidateQueries({ queryKey: ['sessions'] })
      void qc.invalidateQueries({ queryKey: ['dashboard'] })
      void qc.invalidateQueries({ queryKey: ['trends'] })
    },
  })
  const reset = <T,>(set: (v: T) => void) => (v: T) => {
    set(v)
    setPage(1)
  }
  const dateField = 'min-h-11 rounded-lg border border-brand-slate-100 bg-white px-2 text-base dark:border-brand-slate-700 dark:bg-brand-slate-900 sm:min-h-9 sm:text-sm'

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Sessions</h1>
        <div className="flex flex-wrap gap-2">
          <Link to="/rounds/new"><Button size="sm">New round</Button></Link>
          <Link to="/range"><Button size="sm" variant="secondary">Range</Button></Link>
          <Link to="/short-game"><Button size="sm" variant="secondary">Short game</Button></Link>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div role="group" aria-label="Session type" className="inline-flex overflow-hidden rounded-lg border border-brand-slate-100 dark:border-brand-slate-700">
          {FILTERS.map((f) => (
            <button key={f.id} type="button" aria-pressed={type === f.id} onClick={() => reset(setType)(f.id)} className={cn('min-h-11 px-3 text-sm sm:min-h-9', type === f.id ? 'bg-brand-green-500 text-white' : 'hover:bg-brand-slate-50 dark:hover:bg-brand-slate-700')}>
              {f.label}
            </button>
          ))}
        </div>
        <label className="flex flex-col text-xs text-brand-slate-500">From<input type="date" value={from} max={to || undefined} onChange={(e) => reset(setFrom)(e.target.value)} className={dateField} /></label>
        <label className="flex flex-col text-xs text-brand-slate-500">To<input type="date" value={to} min={from || undefined} onChange={(e) => reset(setTo)(e.target.value)} className={dateField} /></label>
        {(from || to) && <button type="button" onClick={() => { setFrom(''); setTo(''); setPage(1) }} className="min-h-11 text-sm underline sm:min-h-0">Clear dates</button>}
      </div>

      {list.isError && <Alert variant="error" title="Could not load sessions"><Button size="sm" variant="secondary" onClick={() => list.refetch()}>Retry</Button></Alert>}
      {list.isLoading ? (
        <div className="space-y-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-14" />)}</div>
      ) : list.data && list.data.sessions.length === 0 ? (
        <Card><EmptyState icon={<CalendarDays />} title="No sessions found" description={type === 'all' && !from && !to ? 'Create a round or a practice session to see it here.' : 'Nothing matches these filters.'} /></Card>
      ) : list.data ? (
        <>
          <Card padding="sm" className="divide-y divide-brand-slate-100 dark:divide-brand-slate-700">
            {list.data.sessions.map((s) => {
              const Icon = ICON[s.type]
              return (
                <div key={s.id} className="flex items-center gap-2 px-2 py-1">
                  <Link to={viewPath(s)} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded px-1 text-sm hover:bg-brand-slate-50 dark:hover:bg-brand-slate-800">
                    <span className="w-16 shrink-0 text-brand-slate-500">{format(parseISO(s.sessionDate), 'MMM d')}</span>
                    <span className="flex w-16 shrink-0 items-center gap-1"><Icon className="h-4 w-4" aria-hidden />{LABEL[s.type]}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{subject(s)}</span>
                      <span className="block text-xs text-brand-slate-500 sm:hidden">{s.keyStat}</span>
                    </span>
                    <span className="hidden shrink-0 text-brand-slate-500 sm:block">{s.keyStat}</span>
                  </Link>
                  <button type="button" aria-label={`Delete ${LABEL[s.type]} on ${format(parseISO(s.sessionDate), 'MMM d')}`} onClick={() => setToDelete(s)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded text-brand-slate-500 hover:text-red-600">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              )
            })}
          </Card>
          {list.data.pages > 1 && (
            <div className="flex items-center justify-between">
              <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}><ChevronLeft className="h-4 w-4" /> Previous</Button>
              <span className="text-sm text-brand-slate-500">Page {list.data.page} of {list.data.pages} · {list.data.total} sessions</span>
              <Button variant="secondary" size="sm" disabled={page >= list.data.pages} onClick={() => setPage((p) => p + 1)}>Next <ChevronRight className="h-4 w-4" /></Button>
            </div>
          )}
        </>
      ) : null}

      <Modal open={toDelete !== null} onClose={() => setToDelete(null)} title="Delete this session?" size="sm">
        <p className="text-sm text-brand-slate-700 dark:text-brand-slate-100">
          {toDelete && `${LABEL[toDelete.type]} on ${format(parseISO(toDelete.sessionDate), 'MMM d, yyyy')}`} and its shots and clips leave your history and trends. This cannot be undone from the app.
        </p>
        {del.isError && <Alert variant="error" className="mt-3">Could not delete. Try again.</Alert>}
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setToDelete(null)}>Cancel</Button>
          <Button variant="danger" loading={del.isPending} onClick={() => toDelete && del.mutate(toDelete.id)}>Delete</Button>
        </div>
      </Modal>
    </div>
  )
}
