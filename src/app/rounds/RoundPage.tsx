import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { format, parseISO } from 'date-fns'
import { Alert, Badge, Button, Card, Input } from '@/components/ui'
import PageSkeleton from '@/components/PageSkeleton'
import QueryError from '@/components/QueryError'
import { ApiError } from '@/lib/api'
import { getImportStatus } from '@/lib/clipApi'
import { getRound, updateRound, type RoundDetail, type RoundHole } from '@/lib/roundApi'
import { computeStats, entryStatus, fmtSG, fmtToPar, scoreTone, type ScoreTone } from '@/lib/roundStats'
import VoiceReviewPanel from '@/components/rounds/VoiceReviewPanel'
import { cn } from '@/lib/utils'

const TONE: Record<ScoreTone, string> = {
  eagle: 'bg-brand-green-500 text-white',
  birdie: 'bg-brand-green-100 text-brand-green-800 dark:bg-brand-green-900 dark:text-brand-green-100',
  par: '',
  bogey: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
  double: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200',
}

function Scorecard({ data }: { data: RoundDetail }) {
  const halves: RoundHole[][] = [data.holes.slice(0, 9), data.holes.slice(9)].filter((h) => h.length > 0)
  const summary = (n: number) => data.holeSummaries.find((s) => s.holeNumber === n)
  return (
    <div className="space-y-4 overflow-x-auto">
      {halves.map((half, i) => {
        const label = i === 0 ? 'Out' : 'In'
        const scored = half.filter((h) => summary(h.number)?.score != null)
        const total = scored.reduce((a, h) => a + (summary(h.number)?.score ?? 0), 0)
        return (
          <table key={i} className="w-full min-w-[520px] border-collapse text-center text-sm">
            <thead>
              <tr className="text-xs text-brand-slate-500">
                <th className="w-14 py-1 text-left font-normal">Hole</th>
                {half.map((h) => <th key={h.number} className="font-normal">{h.number}</th>)}
                <th className="font-medium">{label}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="py-1 text-left text-xs text-brand-slate-500">Par</td>
                {half.map((h) => <td key={h.number}>{h.par}</td>)}
                <td className="font-medium">{half.reduce((a, h) => a + h.par, 0)}</td>
              </tr>
              <tr>
                <td className="py-1 text-left text-xs text-brand-slate-500">Score</td>
                {half.map((h) => {
                  const s = summary(h.number)?.score
                  return (
                    <td key={h.number} className="p-0.5">
                      {s != null ? <span className={cn('inline-flex h-7 w-7 items-center justify-center rounded-full font-medium', TONE[scoreTone(s, h.par)])}>{s}</span> : <span className="text-brand-slate-400">·</span>}
                    </td>
                  )
                })}
                <td className="font-semibold">{scored.length ? total : '–'}</td>
              </tr>
              <tr>
                <td className="py-1 text-left text-xs text-brand-slate-500">Putts</td>
                {half.map((h) => <td key={h.number} className="text-xs">{summary(h.number)?.putts ?? ''}</td>)}
                <td className="text-xs">{half.reduce((a, h) => a + (summary(h.number)?.putts ?? 0), 0) || ''}</td>
              </tr>
            </tbody>
          </table>
        )
      })}
    </div>
  )
}

function EditRound({ data, onDone }: { data: RoundDetail; onDone: () => void }) {
  const qc = useQueryClient()
  const s = data.session
  const [date, setDate] = useState(s.sessionDate)
  const [weather, setWeather] = useState(s.weatherConditions ?? '')
  const [temp, setTemp] = useState(s.temperatureF === null ? '' : String(s.temperatureF))
  const [wind, setWind] = useState(s.windDescription ?? '')
  const save = useMutation({
    mutationFn: () => updateRound(s.id, { sessionDate: date, weatherConditions: weather || null, temperatureF: temp === '' ? null : Number(temp), windDescription: wind || null }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['round', s.id] })
      onDone()
    },
  })
  return (
    <Card className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <Input label="Weather" value={weather} maxLength={40} onChange={(e) => setWeather(e.target.value)} />
        <Input label="Temperature (°F)" type="number" value={temp} onChange={(e) => setTemp(e.target.value)} />
        <Input label="Wind" value={wind} maxLength={100} onChange={(e) => setWind(e.target.value)} />
      </div>
      {save.isError && <Alert variant="error">{save.error instanceof ApiError ? save.error.message : 'Could not save.'}</Alert>}
      <div className="flex gap-2">
        <Button loading={save.isPending} disabled={!date} onClick={() => save.mutate()}>Save</Button>
        <Button variant="ghost" onClick={onDone}>Cancel</Button>
      </div>
    </Card>
  )
}

export default function RoundPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const round = useQuery({ queryKey: ['round', id], queryFn: () => getRound(id), retry: false })
  const imports = useQuery({ queryKey: ['import-status', id], queryFn: () => getImportStatus(id), enabled: !!round.data })
  const toReview = imports.data?.needsReview ?? 0

  if (round.isPending) return <PageSkeleton />
  if (round.isError || !round.data) return <QueryError error={round.error} subject="Round" onRetry={() => void round.refetch()} back={{ label: 'Back to dashboard', onClick: () => navigate('/dashboard') }} />

  const data = round.data
  const s = data.session
  const st = computeStats(data.holes, data.holeSummaries, data.shots)
  const pct = (a: number, b: number) => (b ? `${a}/${b} (${Math.round((a / b) * 100)}%)` : '–')
  const dateLabel = format(parseISO(s.sessionDate), 'MMM d, yyyy')
  const conditions = [s.weatherConditions, s.temperatureF !== null ? `${s.temperatureF}°F` : null, s.windDescription].filter(Boolean).join(' · ')

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">{s.courseName ?? 'Round'}{s.teeUsed ? ` · ${s.teeUsed} tees` : ''}</h1>
          <p className="text-sm text-brand-slate-500">{dateLabel}{conditions ? ` · ${conditions}` : ''}</p>
        </div>
        {!editing && <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>Edit</Button>}
      </div>
      {editing && <EditRound data={data} onDone={() => setEditing(false)} />}

      <Card>
        {st.holesEntered === 0 ? (
          <p className="text-sm text-brand-slate-500">No holes entered yet.</p>
        ) : (
          <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
            <div><dt className="text-brand-slate-500">Score</dt><dd className="text-lg font-semibold">{st.totalScore} <span className="text-sm font-normal">({fmtToPar(st.scoreToPar)})</span></dd></div>
            <div><dt className="text-brand-slate-500">Fairways</dt><dd className="font-medium">{pct(st.firHit, st.firPossible)}</dd></div>
            <div><dt className="text-brand-slate-500">Greens</dt><dd className="font-medium">{pct(st.girHit, st.girPossible)}</dd></div>
            <div><dt className="text-brand-slate-500">Putts</dt><dd className="font-medium">{st.puttsHoles ? st.putts : '–'}</dd></div>
          </dl>
        )}
        {st.sg && (
          <p className="mt-4 border-t border-brand-slate-100 pt-3 text-sm dark:border-brand-slate-700">
            <span className="text-brand-slate-500">Strokes gained: </span>
            Off tee {fmtSG(st.sg.offTee)} · Approach {fmtSG(st.sg.approach)} · Around green {fmtSG(st.sg.aroundGreen)} · Putting {fmtSG(st.sg.putting)}
            <span className="font-medium"> · Total {fmtSG(st.sg.total)}</span>
          </p>
        )}
      </Card>

      <VoiceReviewPanel sessionId={id} />

      <Card><Scorecard data={data} /></Card>

      <div className="flex flex-wrap gap-2">
        <Link to={`/rounds/${id}/enter`}><Button>{st.holesEntered ? 'Continue entering data' : 'Enter data'}</Button></Link>
        <Link to={`/import?round=${id}`}><Button variant="secondary">Import clips</Button></Link>
        {toReview > 0 && <Link to={`/import?round=${id}&tab=review`}><Button variant="secondary">Review {toReview} clip{toReview === 1 ? '' : 's'}</Button></Link>}
      </div>

      <Card className="divide-y divide-brand-slate-100 p-0 dark:divide-brand-slate-700">
        {data.holes.map((h) => {
          const sum = data.holeSummaries.find((x) => x.holeNumber === h.number)
          const shotCount = data.shots.filter((x) => x.holeNumber === h.number).length
          const status = entryStatus(sum, shotCount)
          return (
            <Link key={h.number} to={`/rounds/${id}/holes/${h.number}`} className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-brand-slate-50 dark:hover:bg-brand-slate-800">
              <span>H{h.number} · Par {h.par}{h.yards ? ` · ${h.yards} yds` : ''}{sum?.score != null ? ` · Score ${sum.score}` : ''}</span>
              <span className="flex items-center gap-2">
                {shotCount > 0 && <span className="text-xs text-brand-slate-500">{shotCount} shot{shotCount === 1 ? '' : 's'}</span>}
                <Badge variant={status === 'complete' ? 'green' : status === 'partial' ? 'amber' : 'gray'}>
                  {status === 'complete' ? 'Complete' : status === 'partial' ? 'Partial' : 'Not started'}
                </Badge>
              </span>
            </Link>
          )
        })}
      </Card>
      {data.clipCount > 0 && <p className="text-sm text-brand-slate-500">{data.clipCount} clip{data.clipCount === 1 ? '' : 's'} imported for this round.</p>}
    </div>
  )
}
