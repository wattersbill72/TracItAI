import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { format, parseISO } from 'date-fns'
import { Alert, Button, Card, EmptyState, Input, Skeleton } from '@/components/ui'
import { PATHS, createPractice, listSessions, type PracticeType } from '@/lib/practiceApi'
import { TTL } from '@/lib/queryTtl'

const COPY = {
  range: { title: 'Range sessions', noun: 'range session', focus: 'Working on', placeholder: '6-iron ball position and early release', note: 'Film down the line and face-on if you can; clips import the same way as on a round.' },
  short_game: { title: 'Short game', noun: 'short game session', focus: 'Focus', placeholder: 'Chipping from 30 yards, 10-foot putts', note: 'A face-on camera is the most useful angle for short game.' },
} as const

export default function PracticeListPage({ type }: { type: PracticeType }) {
  const c = COPY[type]
  const navigate = useNavigate()
  const today = new Date().toISOString().slice(0, 10)
  const [date, setDate] = useState(today)
  const [intention, setIntention] = useState('')
  const [cameras, setCameras] = useState(false)
  const list = useQuery({ queryKey: ['sessions', type], queryFn: () => listSessions({ type, limit: '20' }), staleTime: TTL.sessionList })
  const create = useMutation({
    mutationFn: () => createPractice({ type, sessionDate: date, intention: intention.trim() || undefined, camerasConfigured: cameras }),
    onSuccess: (r) => navigate(`${PATHS[type]}/${r.session.id}`),
  })

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{c.title}</h1>
      <Card className="space-y-3">
        <h2 className="font-semibold">New {c.noun}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input label="Date" type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} />
          <Input label={c.focus} value={intention} maxLength={200} placeholder={c.placeholder} onChange={(e) => setIntention(e.target.value)} />
        </div>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" className="h-5 w-5" checked={cameras} onChange={(e) => setCameras(e.target.checked)} /> I am filming this session
        </label>
        <p className="text-xs text-brand-slate-500">{c.note}</p>
        {create.isError && <Alert variant="error">Could not create the session. Try again.</Alert>}
        <Button loading={create.isPending} disabled={!date} onClick={() => create.mutate()}>Start session</Button>
      </Card>

      {list.isLoading ? (
        <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-14" />)}</div>
      ) : list.isError ? (
        <Alert variant="error" title="Could not load sessions">
          <Button size="sm" variant="secondary" onClick={() => list.refetch()}>Retry</Button>
        </Alert>
      ) : list.data?.sessions.length ? (
        <Card padding="sm" className="divide-y divide-brand-slate-100 dark:divide-brand-slate-700">
          {list.data.sessions.map((s) => (
            <Link key={s.id} to={`${PATHS[type]}/${s.id}`} className="flex min-h-14 items-center justify-between gap-3 px-3 py-2 text-sm hover:bg-brand-slate-50 dark:hover:bg-brand-slate-800">
              <span className="min-w-0">
                <span className="block font-medium">{format(parseISO(s.sessionDate), 'MMM d, yyyy')}</span>
                <span className="block truncate text-brand-slate-500">{s.intention || 'No focus set'}</span>
              </span>
              <span className="shrink-0 text-brand-slate-500">{s.keyStat}</span>
            </Link>
          ))}
        </Card>
      ) : (
        <Card><EmptyState title={`No ${c.noun}s yet`} description="Start one above; shots you add or speak land here." /></Card>
      )}
      <p className="text-sm text-brand-slate-500"><Link to="/sessions" className="underline">All sessions</Link></p>
    </div>
  )
}
