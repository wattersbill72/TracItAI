import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Alert, Badge, Button, Card, Input, Spinner } from '@/components/ui'
import QueryError from '@/components/QueryError'
import AutoTagPanel from '@/components/shots/AutoTagPanel'
import ManualTagPanel from '@/components/shots/ManualTagPanel'
import ShotVideo from '@/components/shots/ShotVideo'
import { ApiError } from '@/lib/api'
import { CLUBS } from '@/lib/clubs'
import { LIE_LABELS, RESULT_LABELS } from '@/lib/roundApi'
import { editShot, getShot, saveSgOverride, type ShotDetail } from '@/lib/shotApi'
import { fmtSG } from '@/lib/roundStats'
import { TTL } from '@/lib/queryTtl'

const CAT_LABEL = { off_tee: 'Off the tee', approach: 'Approach', around_green: 'Around the green', putting: 'Putting' } as const
const sel = 'h-9 w-full rounded-md border border-brand-slate-200 bg-white px-2 text-sm dark:border-brand-slate-600 dark:bg-brand-slate-800'

function EditShot({ shot, onDone }: { shot: ShotDetail; onDone: () => void }) {
  const [club, setClub] = useState(shot.club ?? '')
  const [dist, setDist] = useState(shot.distanceYards?.toString() ?? '')
  const [lie, setLie] = useState(shot.lie ?? '')
  const [result, setResult] = useState(shot.shotResult ?? '')
  const [err, setErr] = useState<string | null>(null)
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <select className={sel} aria-label="Club" value={club} onChange={(e) => setClub(e.target.value)}><option value="">Club</option>{CLUBS.map((c) => <option key={c}>{c}</option>)}</select>
        <input className={sel} type="number" min={0} max={700} aria-label="Yards" placeholder="Yards" value={dist} onChange={(e) => setDist(e.target.value)} />
        <select className={sel} aria-label="Lie" value={lie} onChange={(e) => setLie(e.target.value)}><option value="">Lie</option>{Object.entries(LIE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <select className={sel} aria-label="Result" value={result} onChange={(e) => setResult(e.target.value)}><option value="">Result</option>{Object.entries(RESULT_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      </div>
      {err && <Alert variant="error">{err}</Alert>}
      <div className="flex gap-2">
        <Button size="sm" onClick={async () => {
          try {
            await editShot(shot.id, { club: club || null, distanceYards: dist === '' ? null : Number(dist), lie: lie || null, shotResult: result || null })
            onDone()
          } catch (e) { setErr(e instanceof ApiError ? e.message : 'Could not save') }
        }}>Save</Button>
        <Button size="sm" variant="ghost" onClick={onDone}>Cancel</Button>
      </div>
    </div>
  )
}

function SgOverride({ shot, onChanged }: { shot: ShotDetail; onChanged: () => void }) {
  const [v, setV] = useState({ sgOffTee: '', sgApproach: '', sgAroundGreen: '', sgPutting: '' })
  const [err, setErr] = useState<string | null>(null)
  const fields: [keyof typeof v, string][] = [['sgOffTee', 'Off tee'], ['sgApproach', 'Approach'], ['sgAroundGreen', 'Around green'], ['sgPutting', 'Putting']]
  return (
    <Card className="space-y-3">
      <h2 className="font-semibold">Manual strokes gained</h2>
      <p className="text-sm text-brand-slate-500">Enter values from another app to replace the calculation for this shot.{shot.sgSource !== 'calculated' && ' Currently using manual values.'}</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {fields.map(([k, l]) => <Input key={k} label={l} type="number" step="0.01" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />)}
      </div>
      {err && <Alert variant="error">{err}</Alert>}
      <div className="flex gap-2">
        <Button size="sm" onClick={async () => {
          setErr(null)
          try {
            await saveSgOverride(shot.id, Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x === '' ? null : Number(x)])))
            onChanged()
          } catch (e) { setErr(e instanceof ApiError ? e.message : 'Could not save') }
        }}>Save values</Button>
        {shot.sgSource !== 'calculated' && <Button size="sm" variant="ghost" onClick={async () => { await saveSgOverride(shot.id, { clear: true }); onChanged() }}>Use calculated</Button>}
      </div>
    </Card>
  )
}

export default function ShotPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [editing, setEditing] = useState(false)
  const q = useQuery({ queryKey: ['shot', id], queryFn: () => getShot(id), staleTime: TTL.shot, retry: false })
  if (q.isPending) return <Spinner />
  if (q.isError || !q.data) return <QueryError error={q.error} subject="Shot" onRetry={() => void q.refetch()} back={{ label: 'Back to dashboard', onClick: () => navigate('/dashboard') }} />
  const s = q.data.shot
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['shot', id] })
    void qc.invalidateQueries({ queryKey: ['round', s.sessionId] })
  }
  const cat = s.sgOffTee !== null ? 'off_tee' : s.sgApproach !== null ? 'approach' : s.sgAroundGreen !== null ? 'around_green' : s.sgPutting !== null ? 'putting' : null
  const summary = [s.club, s.distanceYards !== null ? `${s.distanceYards} yds${s.distanceSource === 'gps' ? ' (GPS)' : ''}` : null].filter(Boolean).join(' · ')
  const flow = [s.lie ? LIE_LABELS[s.lie] : null, s.shotResult ? RESULT_LABELS[s.shotResult] : null].filter(Boolean).join(' → ')

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between gap-2">
        <Button variant="ghost" size="sm" disabled={!s.prevShotId} onClick={() => s.prevShotId && navigate(`/shots/${s.prevShotId}`)}><ChevronLeft className="h-4 w-4" /> Previous</Button>
        <Link to={s.sessionType === 'round' ? `/rounds/${s.sessionId}/holes/${s.holeNumber}` : `/${s.sessionType === 'range' ? 'range' : 'short-game'}/${s.sessionId}`} className="text-sm font-medium hover:underline">
          {s.sessionType === 'round' ? `Hole ${s.holeNumber} · Shot ${s.shotNumber}` : `${s.sessionType === 'range' ? 'Range' : 'Short game'}${s.shotType ? ` · ${s.shotType}` : ''} · Shot ${s.shotNumber}`}
        </Link>
        <Button variant="ghost" size="sm" disabled={!s.nextShotId} onClick={() => s.nextShotId && navigate(`/shots/${s.nextShotId}`)}>Next <ChevronRight className="h-4 w-4" /></Button>
      </div>

      <ShotVideo shotId={s.id} clips={s.clips} label={summary} shortGame={s.sessionType === 'short_game'} />

      <Card className="space-y-2">
        {editing ? (
          <EditShot shot={s} onDone={() => { setEditing(false); refresh() }} />
        ) : (
          <>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold">{summary || 'No club or distance'}</p>
                <p className="text-sm text-brand-slate-500">{flow || 'No lie or result'}{s.pinDistanceFeet !== null ? ` · ${s.pinDistanceFeet} ft left` : ''}</p>
              </div>
              <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>Edit shot data</Button>
            </div>
            {s.sgTotal !== null ? (
              <p className="text-sm">
                SG {fmtSG(s.sgTotal)} {cat && <span className="text-brand-slate-500">({CAT_LABEL[cat]})</span>}
                {s.sgSource !== 'calculated' && <Badge variant="blue" className="ml-2">Manual</Badge>}
              </p>
            ) : (
              <p className="text-sm text-brand-slate-500">No SG yet: it needs a start distance and the next shot or a finished hole.</p>
            )}
            {s.voiceTranscript && <p className="text-xs text-brand-slate-500">Heard: "{s.voiceTranscript.slice(0, 300)}"</p>}
          </>
        )}
      </Card>

      <AutoTagPanel tags={s.tags} onChanged={refresh} />
      <ManualTagPanel key={s.id} shotId={s.id} tags={s.tags} notes={s.notes} onChanged={refresh} />
      <SgOverride key={`sg-${s.id}-${s.sgSource}`} shot={s} onChanged={refresh} />
    </div>
  )
}
