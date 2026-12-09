import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { format, parseISO } from 'date-fns'
import { Upload } from 'lucide-react'
import { Alert, Badge, Button, Card, ConfidenceBar, EmptyState, ProgressBar, Spinner, Tabs } from '@/components/ui'
import { ApiError } from '@/lib/api'
import { getImportStatus, listRounds, processClip, resolveClarification, uploadClip, type ImportClip, type ReviewEntry } from '@/lib/clipApi'
import { getRound } from '@/lib/roundApi'
import { cn } from '@/lib/utils'

const MAX_BYTES = 4 * 1024 * 1024 * 1024
const CONCURRENCY = 3

interface LocalItem {
  key: string
  name: string
  state: 'queued' | 'uploading' | 'processing' | 'error'
  pct: number
  error?: string
  clipId?: string
}

function validate(f: File): string | null {
  if (!/\.mp4$/i.test(f.name) || (f.type && f.type !== 'video/mp4')) return 'Only MP4 files are accepted'
  if (f.size === 0) return 'File is empty'
  if (f.size > MAX_BYTES) return 'File is larger than 4 GB'
  return null
}

function serverStage(c: ImportClip): { label: string; tone: 'gray' | 'blue' | 'green' | 'amber' | 'red' } {
  if (c.processingStatus === 'failed') return { label: c.processingError === 'Discarded by user' ? 'Discarded' : 'Failed', tone: 'red' }
  if (c.processingStatus === 'pending') return { label: 'Waiting to process', tone: 'gray' }
  if (c.processingStatus === 'processing') {
    if (c.gpmfStatus === 'processing' || c.gpmfStatus === 'pending') return { label: 'Reading metadata', tone: 'blue' }
    if (c.transcriptStatus === 'processing' || c.transcriptStatus === 'pending') return { label: 'Transcribing', tone: 'blue' }
    return { label: 'Classifying', tone: 'blue' }
  }
  return c.needsReview ? { label: 'Needs review', tone: 'amber' } : { label: 'Done', tone: 'green' }
}

function UploadTab({ sessionId, items, onFiles, onRetry }: { sessionId: string; items: LocalItem[]; onFiles: (f: File[]) => void; onRetry: (clipId: string, force: boolean) => void }) {
  const status = useQuery({ queryKey: ['import-status', sessionId], queryFn: () => getImportStatus(sessionId) })
  const [over, setOver] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const localIds = new Set(items.map((i) => i.clipId).filter(Boolean))
  const server = (status.data?.clips ?? []).filter((c) => !localIds.has(c.id))
  const s = status.data
  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => { e.preventDefault(); setOver(true) }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); onFiles([...e.dataTransfer.files]) }}
        className={cn('hidden flex-col items-center gap-2 rounded-xl border-2 border-dashed p-10 text-center sm:flex', over ? 'border-brand-green-500 bg-brand-green-50 dark:bg-brand-green-900' : 'border-brand-slate-200 dark:border-brand-slate-600')}
      >
        <Upload className="h-8 w-8 text-brand-slate-500" />
        <p className="text-sm">Drop MP4 clips here</p>
      </div>
      <input ref={input} type="file" accept="video/mp4,.mp4" multiple className="hidden" onChange={(e) => { onFiles([...(e.target.files ?? [])]); e.target.value = '' }} />
      <Button onClick={() => input.current?.click()}>Choose video files</Button>
      <p className="text-xs text-brand-slate-500">Name your cameras "DTL" and "FO" in GoPro Quik and the app detects the angle automatically. MP4 only, up to 4 GB each.</p>

      {s && (
        <p className="text-sm text-brand-slate-500">
          {s.uploaded} uploaded · {s.matched} matched · {s.needsReview} need review{s.processing ? ` · ${s.processing} processing` : ''}{s.failed ? ` · ${s.failed} failed` : ''}
        </p>
      )}
      <div className="space-y-2">
        {items.map((i) => (
          <Card key={i.key} className="space-y-2 p-3">
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="truncate">{i.name}</span>
              <Badge variant={i.state === 'error' ? 'red' : i.state === 'queued' ? 'gray' : 'blue'}>
                {i.state === 'queued' ? 'Queued' : i.state === 'uploading' ? `Uploading ${Math.round(i.pct)}%` : i.state === 'processing' ? 'Processing' : 'Failed'}
              </Badge>
            </div>
            {i.state === 'uploading' && <ProgressBar value={i.pct} size="sm" label={`Uploading ${i.name}`} />}
            {i.error && <p className="text-xs text-red-600">{i.error}</p>}
          </Card>
        ))}
        {server.map((c) => {
          const st = serverStage(c)
          return (
            <Card key={c.id} className="flex items-center justify-between gap-2 p-3 text-sm">
              <div className="min-w-0">
                <p className="truncate">{c.filename}</p>
                {c.processingError && c.processingStatus === 'failed' && c.processingError !== 'Discarded by user' && <p className="text-xs text-red-600">{c.processingError}</p>}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Badge variant={st.tone}>{st.label}</Badge>
                {(c.processingStatus === 'pending' || (c.processingStatus === 'failed' && c.processingError !== 'Discarded by user')) && (
                  <Button size="sm" variant="secondary" onClick={() => onRetry(c.id, false)}>{c.processingStatus === 'failed' ? 'Retry' : 'Process'}</Button>
                )}
                {c.processingStatus === 'processing' && <Button size="sm" variant="ghost" onClick={() => onRetry(c.id, true)}>Stuck? Restart</Button>}
              </div>
            </Card>
          )
        })}
        {!status.isPending && items.length === 0 && server.length === 0 && <p className="text-sm text-brand-slate-500">No clips uploaded for this round yet.</p>}
      </div>
    </div>
  )
}

function ReviewCard({ entry, holes, onDone, active }: { entry: ReviewEntry; holes: number; onDone: () => void; active: boolean }) {
  const [angle, setAngle] = useState<'dtl' | 'face_on' | null>(entry.suggestedAngle === 'dtl' || entry.suggestedAngle === 'face_on' ? entry.suggestedAngle : null)
  const [hole, setHole] = useState<number | null>(entry.suggestedHole)
  const [learn, setLearn] = useState(true)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const submit = async (cameraAngle: 'dtl' | 'face_on' | 'discard') => {
    setBusy(true)
    setErr(null)
    try {
      await resolveClarification(entry.id, { cameraAngle, holeNumber: cameraAngle === 'discard' ? null : hole, learnFromThis: learn })
      onDone()
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Could not save.')
      setBusy(false)
    }
  }
  // Desktop keys on the first card: arrows pick the angle, digits pick the hole (type 1 then 2 for 12), Enter confirms.
  const typed = useRef('')
  useEffect(() => {
    if (!active) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) return
      if (e.key === 'ArrowLeft') setAngle('dtl')
      else if (e.key === 'ArrowRight') setAngle('face_on')
      else if (e.key === 'Enter' && angle && !busy) void submit(angle)
      else if (/^\d$/.test(e.key)) {
        typed.current = (typed.current + e.key).slice(-2)
        const n = Number(typed.current)
        if (n >= 1 && n <= holes) setHole(n)
        clearTimeout(timer)
        timer = setTimeout(() => { typed.current = '' }, 700)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); clearTimeout(timer) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, angle, busy, hole, learn, holes])
  const pick = (selected: boolean) => cn('h-9 rounded-md border px-3 text-sm', selected ? 'border-brand-green-500 bg-brand-green-500 text-white' : 'border-brand-slate-200 hover:bg-brand-slate-100 dark:border-brand-slate-600 dark:hover:bg-brand-slate-700')
  return (
    <Card className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-sm font-medium">{entry.filename}</p>
        {entry.priority === 'high' && <Badge variant="red">Needs a look</Badge>}
      </div>
      <ConfidenceBar value={(entry.confidence ?? 0) * 100} />
      <ul className="text-xs text-brand-slate-500">
        {entry.breakdown.map((b) => <li key={b.name}>{b.detail}</li>)}
      </ul>
      <div className="flex gap-2">
        <button type="button" className={pick(angle === 'dtl')} onClick={() => setAngle('dtl')}>Down the line</button>
        <button type="button" className={pick(angle === 'face_on')} onClick={() => setAngle('face_on')}>Face on</button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {Array.from({ length: holes }, (_, i) => i + 1).map((n) => (
          <button key={n} type="button" aria-label={`Hole ${n}`} className={cn(pick(hole === n), 'w-9 px-0')} onClick={() => setHole(hole === n ? null : n)}>{n}</button>
        ))}
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={learn} onChange={(e) => setLearn(e.target.checked)} /> Learn from this</label>
      {err && <Alert variant="error">{err}</Alert>}
      <div className="flex gap-2">
        <Button loading={busy} disabled={!angle} onClick={() => angle && submit(angle)}>Confirm</Button>
        <Button variant="ghost" disabled={busy} onClick={onDone}>Skip</Button>
        <Button variant="ghost" disabled={busy} onClick={() => submit('discard')}>Discard clip</Button>
      </div>
    </Card>
  )
}

/** Where a session lives in the app, by type. */
const sessionPath = (list: { id: string; type: string }[], id: string) => {
  const t = list.find((r) => r.id === id)?.type
  return t === 'range' ? `/range/${id}` : t === 'short_game' ? `/short-game/${id}` : `/rounds/${id}`
}

export default function ImportPage() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const qc = useQueryClient()
  const rounds = useQuery({ queryKey: ['rounds'], queryFn: listRounds })
  const sessionId = params.get('round') ?? rounds.data?.rounds[0]?.id ?? ''
  const [tab, setTab] = useState(params.get('tab') === 'review' ? 'review' : 'upload')
  const [items, setItems] = useState<LocalItem[]>([])
  const [skipped, setSkipped] = useState<string[]>([])
  const queue = useRef<{ key: string; file: File }[]>([])
  const active = useRef(0)
  const sessionRef = useRef(sessionId)
  useEffect(() => { sessionRef.current = sessionId }, [sessionId])

  const status = useQuery({
    queryKey: ['import-status', sessionId],
    queryFn: () => getImportStatus(sessionId),
    enabled: !!sessionId,
    refetchInterval: (q) => (q.state.data && q.state.data.processing === 0 && items.every((i) => i.state === 'error') ? false : 3000),
  })
  const round = useQuery({ queryKey: ['round', sessionId], queryFn: () => getRound(sessionId), enabled: !!sessionId })

  const patch = (key: string, p: Partial<LocalItem>) => setItems((cur) => cur.map((i) => (i.key === key ? { ...i, ...p } : i)))
  const refresh = () => qc.invalidateQueries({ queryKey: ['import-status', sessionRef.current] })

  const pump = () => {
    while (active.current < CONCURRENCY && queue.current.length) {
      const next = queue.current.shift()
      if (!next) break
      active.current++
      const { key, file } = next
      patch(key, { state: 'uploading', pct: 0 })
      uploadClip(file, sessionRef.current, (pct) => patch(key, { pct }))
        .then(async (clipId) => {
          patch(key, { state: 'processing', pct: 100, clipId })
          void refresh()
          try {
            await processClip(clipId)
            setItems((cur) => cur.filter((i) => i.key !== key))
          } catch (e) {
            patch(key, { state: 'error', error: e instanceof ApiError ? e.message : 'Processing failed. Use Retry in the list.' })
          }
        })
        .catch((e) => patch(key, { state: 'error', error: e instanceof Error ? e.message : 'Upload failed' }))
        .finally(() => {
          active.current--
          void refresh()
          pump()
        })
    }
  }

  const onFiles = (files: File[]) => {
    const added: LocalItem[] = []
    for (const f of files) {
      const key = `${f.name}-${f.size}-${crypto.randomUUID()}`
      const err = validate(f)
      added.push({ key, name: f.name, state: err ? 'error' : 'queued', pct: 0, error: err ?? undefined })
      if (!err) queue.current.push({ key, file: f })
    }
    setItems((cur) => [...added, ...cur])
    pump()
  }
  const onRetry = async (clipId: string, force: boolean) => {
    try {
      await processClip(clipId, { force })
    } finally {
      void refresh()
    }
  }

  if (rounds.isPending) return <Spinner />
  if (!rounds.data?.rounds.length) {
    return <EmptyState title="Create a round first" description="Clips attach to a round." action={{ label: 'New round', onClick: () => navigate('/rounds/new') }} />
  }

  const s = status.data
  // Skipped cards sink to the bottom of the queue instead of disappearing.
  const review = [...(s?.review ?? [])].sort((a, b) => Number(skipped.includes(a.id)) - Number(skipped.includes(b.id)))
  const matched = (s?.clips ?? []).filter((c) => c.processingStatus === 'complete' && !c.needsReview && c.cameraAngle && c.cameraAngle !== 'unknown')
  const holes = round.data?.holes.length ?? 18

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Import clips</h1>
        <select
          aria-label="Round"
          className="h-10 rounded-md border border-brand-slate-200 bg-white px-2 text-sm dark:border-brand-slate-600 dark:bg-brand-slate-800"
          value={sessionId}
          onChange={(e) => setParams({ round: e.target.value })}
        >
          {rounds.data.rounds.map((r) => (
            <option key={r.id} value={r.id}>{r.type === 'round' ? (r.courseName ?? 'Round') : r.type === 'range' ? 'Range' : 'Short game'} · {format(parseISO(r.sessionDate), 'MMM d, yyyy')}</option>
          ))}
        </select>
      </div>
      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'upload', label: 'Upload' },
          { id: 'review', label: 'Needs review', count: review.length },
          { id: 'matched', label: 'Matched' },
          { id: 'accuracy', label: 'Model accuracy' },
        ]}
      />
      {tab === 'upload' && <UploadTab sessionId={sessionId} items={items} onFiles={onFiles} onRetry={onRetry} />}
      {tab === 'review' && (
        <div className="space-y-3">
          {review.length === 0 && <p className="text-sm text-brand-slate-500">Nothing needs review.</p>}
          {review.length > 1 && (
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" onClick={async () => {
                for (const r of review.filter((x) => x.suggestedAngle === 'dtl' || x.suggestedAngle === 'face_on')) await resolveClarification(r.id, { cameraAngle: r.suggestedAngle as 'dtl' | 'face_on', holeNumber: r.suggestedHole, learnFromThis: true }).catch(() => undefined)
                void refresh()
              }}>Accept all suggestions</Button>
              <Button variant="ghost" size="sm" onClick={async () => {
                if (!window.confirm(`Discard ${review.length} clips? They will not be matched.`)) return
                for (const r of review) await resolveClarification(r.id, { cameraAngle: 'discard', holeNumber: null, learnFromThis: false }).catch(() => undefined)
                void refresh()
              }}>Reject all</Button>
            </div>
          )}
          {review.map((r, i) => (
            <ReviewCard key={r.id} entry={r} holes={holes} active={i === 0} onDone={() => { setSkipped((cur) => [...cur, r.id]); void refresh() }} />
          ))}
        </div>
      )}
      {tab === 'matched' && (
        <Card className="divide-y divide-brand-slate-100 p-0 dark:divide-brand-slate-700">
          {matched.length === 0 && <EmptyState title="No clips matched yet" action={{ label: 'Upload clips', onClick: () => setTab('upload') }} />}
          {matched.map((c) => (
            <Link key={c.id} to={sessionPath(rounds.data.rounds, sessionId)} className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-brand-slate-50 dark:hover:bg-brand-slate-800">
              <span className="truncate">{c.filename}</span>
              <span className="shrink-0 text-brand-slate-500">
                {c.holeNumber ? `Hole ${c.holeNumber} · ` : ''}{c.cameraAngle === 'dtl' ? 'DTL' : 'Face on'} · {c.matchedShots} shot{c.matchedShots === 1 ? '' : 's'}
                {c.angleConfidence !== null ? ` · ${Math.round(c.angleConfidence * 100)}%` : ''}
              </span>
            </Link>
          ))}
        </Card>
      )}
      {tab === 'accuracy' && (
        <Card className="space-y-4">
          {!s || s.accuracy.resolved === 0 ? (
            <p className="text-sm text-brand-slate-500">Accuracy appears after you resolve a few clips in the review queue.</p>
          ) : (
            <>
              <div><p className="mb-1 text-sm">Camera angle: suggestion matched your answer</p><ConfidenceBar value={(s.accuracy.angle ?? 0) * 100} /></div>
              <div><p className="mb-1 text-sm">Hole: suggestion matched your answer</p><ConfidenceBar value={(s.accuracy.hole ?? 0) * 100} /></div>
              <p className="text-xs text-brand-slate-500">Based on {s.accuracy.resolved} clip{s.accuracy.resolved === 1 ? '' : 's'} you resolved across all rounds.</p>
            </>
          )}
        </Card>
      )}
    </div>
  )
}
