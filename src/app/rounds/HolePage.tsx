import { useEffect } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, ChevronLeft, ChevronRight, Video } from 'lucide-react'
import { Badge, Button, Card, EmptyState } from '@/components/ui'
import PageSkeleton from '@/components/PageSkeleton'
import HoleMarker from '@/components/courses/HoleMarker'
import QueryError from '@/components/QueryError'
import { LIE_LABELS, RESULT_LABELS, getHole } from '@/lib/roundApi'
import { fmtSG, fmtToPar } from '@/lib/roundStats'
import { cn } from '@/lib/utils'

function SgBar({ v }: { v: number | null }) {
  if (v === null) return <span className="text-xs text-brand-slate-400">—</span>
  const w = Math.min(100, Math.abs(v) * 50)
  return (
    <span className="flex items-center gap-2">
      <span className="relative h-2 w-20 rounded bg-brand-slate-100 dark:bg-brand-slate-700" aria-hidden>
        <span className={cn('absolute top-0 h-2 rounded', v >= 0 ? 'left-1/2 bg-brand-green-500' : 'right-1/2 bg-red-500')} style={{ width: `${w / 2}%` }} />
      </span>
      <span className={cn('w-10 text-xs tabular-nums', v >= 0 ? 'text-brand-green-700' : 'text-red-600')}>{fmtSG(v)}</span>
    </span>
  )
}

export default function HolePage() {
  const { id = '', n = '1' } = useParams()
  const hole = Number(n)
  const navigate = useNavigate()
  const q = useQuery({ queryKey: ['hole', id, hole], queryFn: () => getHole(id, hole), retry: false })
  const prev = q.data?.hole.prevHole ?? null
  const next = q.data?.hole.nextHole ?? null

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return
      if (e.key === 'ArrowLeft' && prev) navigate(`/rounds/${id}/holes/${prev}`)
      if (e.key === 'ArrowRight' && next) navigate(`/rounds/${id}/holes/${next}`)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [id, prev, next, navigate])

  if (q.isPending) return <PageSkeleton />
  if (q.isError || !q.data) return <QueryError error={q.error} subject="Hole" onRetry={() => void q.refetch()} back={{ label: 'Back to round', onClick: () => navigate(`/rounds/${id}`) }} />
  const h = q.data.hole
  const s = h.summary
  const score = s?.score ?? null

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" disabled={!prev} onClick={() => prev && navigate(`/rounds/${id}/holes/${prev}`)}><ChevronLeft className="h-4 w-4" /> Hole {prev ?? ''}</Button>
        <Link to={`/rounds/${id}`} className="text-sm font-medium hover:underline">Hole {h.number}</Link>
        <Button variant="ghost" size="sm" disabled={!next} onClick={() => next && navigate(`/rounds/${id}/holes/${next}`)}>Hole {next ?? ''} <ChevronRight className="h-4 w-4" /></Button>
      </div>

      <Card className="space-y-2">
        <p className="text-sm text-brand-slate-500">Par {h.par}{h.yards ? ` · ${h.yards} yds` : ''}</p>
        {score !== null ? (
          <p className="text-sm">
            <span className="font-semibold">Score {score} ({fmtToPar(score - h.par)})</span>
            {s?.fairwayHit != null && ` · Fairway ${s.fairwayHit ? 'hit' : `missed ${s.fairwayMissDirection ?? ''}`}`}
            {s?.gir != null && ` · GIR ${s.gir ? 'yes' : 'no'}`}
            {s?.putts != null && ` · ${s.putts} putts`}
          </p>
        ) : <p className="text-sm text-brand-slate-500">No score entered.</p>}
        {h.shots.some((x) => x.sgTotal !== null) && (
          <p className="text-sm text-brand-slate-500">SG {fmtSG(h.sgSummary.total)} (Off tee {fmtSG(h.sgSummary.offTee)} · Approach {fmtSG(h.sgSummary.approach)} · Around green {fmtSG(h.sgSummary.aroundGreen)} · Putting {fmtSG(h.sgSummary.putting)})</p>
        )}
        <Link to={`/rounds/${id}/enter?hole=${h.number}`}><Button size="sm" variant="secondary">Edit hole summary</Button></Link>
      </Card>

      {h.courseId && (
        <Card className="space-y-2">
          <p className="text-sm font-medium">Mark this hole with GPS</p>
          <HoleMarker courseId={h.courseId} hole={h.number} teeName={h.teeName} />
        </Card>
      )}

      <Card className="divide-y divide-brand-slate-100 p-0 dark:divide-brand-slate-700">
        {h.shots.length === 0 && <EmptyState title="No shots recorded for this hole" action={{ label: 'Add shots', onClick: () => navigate(`/rounds/${id}/enter`) }} />}
        {h.shots.map((x) => {
          const untagged = x.tagCount === 0
          return (
            <Link key={x.id} to={`/shots/${x.id}`} className={cn('flex items-center justify-between gap-3 px-4 py-3 hover:bg-brand-slate-50 dark:hover:bg-brand-slate-800', untagged && 'bg-amber-50/60 dark:bg-amber-950/30')}>
              <div className="min-w-0 text-sm">
                <p className="truncate font-medium">Shot {x.shotNumber} · {x.club ?? '?'}{x.distanceYards !== null ? ` · ${x.distanceYards} yds${x.distanceSource === 'gps' ? ' (GPS)' : ''}` : ''}{x.shotResult ? ` · ${RESULT_LABELS[x.shotResult]}` : x.lie ? ` · ${LIE_LABELS[x.lie]}` : ''}</p>
                <p className="flex items-center gap-2 text-xs text-brand-slate-500">
                  {x.hasClip && <Video className="h-3.5 w-3.5" aria-label="Has video" />}
                  {untagged ? <span className="flex items-center gap-1 text-amber-700"><AlertTriangle className="h-3.5 w-3.5" /> No tags yet</span> : `${x.tagCount} tag${x.tagCount === 1 ? '' : 's'}`}
                  {x.hasUnconfirmedTags && <Badge variant="amber">To review</Badge>}
                </p>
              </div>
              <SgBar v={x.sgTotal} />
            </Link>
          )
        })}
      </Card>
      <Link to={`/rounds/${id}/enter?hole=${h.number}`}><Button variant="secondary">+ Add missed shot</Button></Link>

      <Card className="space-y-2">
        <h2 className="font-semibold">Clips ({h.clips.length})</h2>
        {h.clips.length === 0 && <p className="text-sm text-brand-slate-500">No clips matched to this hole yet. <Link className="underline" to={`/import?round=${id}`}>Import clips</Link></p>}
        {h.clips.map((c) => (
          <p key={c.id} className="text-sm">{c.filename} · {c.cameraAngle === 'dtl' ? 'DTL' : c.cameraAngle === 'face_on' ? 'Face-on' : 'Angle unknown'}{c.durationSeconds ? ` · ${Math.floor(c.durationSeconds / 60)}m${String(c.durationSeconds % 60).padStart(2, '0')}s` : ''}</p>
        ))}
      </Card>
    </div>
  )
}
