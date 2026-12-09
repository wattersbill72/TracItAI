import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { format, parseISO } from 'date-fns'
import { Camera, Trash2, Upload } from 'lucide-react'
import ClubPicker from '@/components/rounds/ClubPicker'
import { Alert, Badge, Button, Card, EmptyState, Input, Skeleton } from '@/components/ui'
import { CLUBS_FOR_TYPE, MAX_CHIP_YARDS, MAX_PUTT_FEET, SHORT_GAME_TYPES, type ShortGameType } from '@/lib/schemas/practice'
import { confirmDraft, getDrafts } from '@/lib/clipApi'
import { rememberClub } from '@/lib/clubs'
import { groupByClub, summarizeShortGame } from '@/lib/practice'
import { addRangeShot, addShortGameShot, deletePracticeShot, getPractice, type PracticeShotDto } from '@/lib/practiceApi'
import { tagLabel } from '@/lib/tags'
import { cn } from '@/lib/utils'

function useRefresh(id: string) {
  const qc = useQueryClient()
  return () => {
    void qc.invalidateQueries({ queryKey: ['practice', id] })
    void qc.invalidateQueries({ queryKey: ['drafts', id] })
    void qc.invalidateQueries({ queryKey: ['sessions'] })
  }
}

function RangeEntry({ id }: { id: string }) {
  const refresh = useRefresh(id)
  const [club, setClub] = useState<string | null>(null)
  const [drill, setDrill] = useState('')
  const [thought, setThought] = useState('')
  const [yards, setYards] = useState('')
  const add = useMutation({
    mutationFn: () => addRangeShot(id, { club: club as string, distanceYards: yards === '' ? undefined : Number(yards), drill: drill.trim() || undefined, swingThoughts: thought.trim() || undefined }),
    onSuccess: () => {
      rememberClub(club as string)
      setThought('')
      setYards('')
      refresh()
    },
  })
  return (
    <Card className="space-y-3">
      <h2 className="font-semibold">Add a shot</h2>
      <ClubPicker value={club} onPick={setClub} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="Drill or intention" value={drill} maxLength={120} placeholder="Ball back, hands ahead" onChange={(e) => setDrill(e.target.value)} />
        <Input label="Swing thought" value={thought} maxLength={300} onChange={(e) => setThought(e.target.value)} />
        <Input label="Distance, yards (optional)" type="number" inputMode="numeric" min={0} max={400} value={yards} onChange={(e) => setYards(e.target.value)} />
      </div>
      {add.isError && <Alert variant="error">The shot was not saved. Try again.</Alert>}
      <Button disabled={!club} loading={add.isPending} onClick={() => add.mutate()}>Add shot</Button>
    </Card>
  )
}

const TYPE_LABEL: Record<ShortGameType, string> = { chip: 'Chip', pitch: 'Pitch', flop: 'Flop', bunker: 'Bunker', putt: 'Putt' }

function ShortGameEntry({ id }: { id: string }) {
  const refresh = useRefresh(id)
  const [shotType, setShotType] = useState<ShortGameType>('chip')
  const [club, setClub] = useState<string>(CLUBS_FOR_TYPE.chip[2])
  const [distance, setDistance] = useState(20)
  const [made, setMade] = useState(false)
  const [thought, setThought] = useState('')
  const putt = shotType === 'putt'
  const max = putt ? MAX_PUTT_FEET : MAX_CHIP_YARDS
  const pickType = (t: ShortGameType) => {
    setShotType(t)
    setClub(CLUBS_FOR_TYPE[t].includes(club) ? club : CLUBS_FOR_TYPE[t][CLUBS_FOR_TYPE[t].length > 2 ? 2 : 0])
    setDistance((d) => Math.min(d, t === 'putt' ? MAX_PUTT_FEET : MAX_CHIP_YARDS))
  }
  const add = useMutation({
    mutationFn: () => addShortGameShot(id, { shotType, club, distance, made, swingThoughts: thought.trim() || undefined }),
    onSuccess: () => {
      setMade(false)
      setThought('')
      refresh()
    },
  })
  const chip = 'min-h-11 rounded-md border px-3 text-sm sm:min-h-9'
  return (
    <Card className="space-y-4">
      <h2 className="font-semibold">Add a shot</h2>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Shot type">
        {SHORT_GAME_TYPES.map((t) => (
          <button key={t} type="button" aria-pressed={shotType === t} onClick={() => pickType(t)} className={cn(chip, shotType === t ? 'border-brand-green-500 bg-brand-green-500 text-white' : 'border-brand-slate-100 hover:bg-brand-slate-50 dark:border-brand-slate-700 dark:hover:bg-brand-slate-800')}>
            {TYPE_LABEL[t]}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Club">
        {CLUBS_FOR_TYPE[shotType].map((c) => (
          <button key={c} type="button" aria-pressed={club === c} onClick={() => setClub(c)} className={cn(chip, club === c ? 'border-brand-green-500 bg-brand-green-500 text-white' : 'border-brand-slate-100 hover:bg-brand-slate-50 dark:border-brand-slate-700 dark:hover:bg-brand-slate-800')}>
            {c}
          </button>
        ))}
      </div>
      <div>
        <label htmlFor="sg-dist" className="text-sm font-medium">Distance: {distance} {putt ? 'ft' : 'yds'}</label>
        <input id="sg-dist" type="range" min={0} max={max} step={1} value={distance} onChange={(e) => setDistance(Number(e.target.value))} className="mt-2 h-11 w-full accent-brand-green-500" />
        <div className="flex justify-between text-xs text-brand-slate-500"><span>0</span><span>{max} {putt ? 'ft' : 'yds'}</span></div>
      </div>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" className="h-5 w-5" checked={made} onChange={(e) => setMade(e.target.checked)} /> {putt ? 'Made' : 'Holed out'}
      </label>
      <Input label="Swing thought" value={thought} maxLength={300} onChange={(e) => setThought(e.target.value)} />
      <p className="flex items-center gap-1 text-xs text-brand-slate-500"><Camera className="h-4 w-4" aria-hidden /> A face-on camera is the most useful angle for short game.</p>
      {add.isError && <Alert variant="error">The shot was not saved. Try again.</Alert>}
      <Button loading={add.isPending} onClick={() => add.mutate()}>Add shot</Button>
    </Card>
  )
}

function Drafts({ id }: { id: string }) {
  const refresh = useRefresh(id)
  const drafts = useQuery({ queryKey: ['drafts', id], queryFn: () => getDrafts(id) })
  const act = useMutation({ mutationFn: (v: { shotId: string; action: 'confirm' | 'discard' }) => confirmDraft(v.shotId, { action: v.action }), onSuccess: refresh })
  const list = drafts.data?.drafts ?? []
  if (!list.length) return null
  return (
    <Card className="space-y-3">
      <h2 className="font-semibold">Review voice shots ({list.length})</h2>
      {list.map((d) => (
        <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-brand-slate-100 pt-3 text-sm first:border-0 first:pt-0 dark:border-brand-slate-700">
          <span className="min-w-0">
            <span className="font-medium">{d.club ?? 'No club heard'}</span>
            {d.swingThoughts && <span className="text-brand-slate-500"> · {d.swingThoughts}</span>}
            {d.clipFilename && <span className="block truncate text-xs text-brand-slate-500">{d.clipFilename}</span>}
          </span>
          <span className="flex gap-2">
            <Button size="sm" disabled={act.isPending} onClick={() => act.mutate({ shotId: d.id, action: 'confirm' })}>Keep</Button>
            <Button size="sm" variant="secondary" disabled={act.isPending} onClick={() => act.mutate({ shotId: d.id, action: 'discard' })}>Discard</Button>
          </span>
        </div>
      ))}
    </Card>
  )
}

function shotLine(s: PracticeShotDto, kind: 'range' | 'short_game') {
  const bits = kind === 'range' ? [s.drill, s.swingThoughts] : [s.shotType ? `${s.shotType}` : null, s.shotType === 'putt' ? (s.pinDistanceFeet !== null ? `${s.pinDistanceFeet} ft` : null) : s.distanceYards !== null ? `${s.distanceYards} yds` : null, s.shotResult === 'holed' ? (s.shotType === 'putt' ? 'made' : 'holed') : null, s.swingThoughts]
  return [...bits, ...s.tags.slice(0, 3).map(tagLabel)].filter(Boolean).join(' · ') || 'No detail'
}

function ShotRow({ s, kind, onDelete, busy }: { s: PracticeShotDto; kind: 'range' | 'short_game'; onDelete: () => void; busy: boolean }) {
  return (
    <li className="flex items-center justify-between gap-2 py-1 text-sm">
      <Link to={`/shots/${s.id}`} className="min-h-11 min-w-0 flex-1 truncate py-2 hover:underline sm:min-h-0 sm:py-0">
        <span className="text-brand-slate-500">Shot {s.shotNumber}: </span>{shotLine(s, kind)}
      </Link>
      <button type="button" aria-label={`Delete shot ${s.shotNumber}`} disabled={busy} onClick={onDelete} className="flex h-11 w-11 shrink-0 items-center justify-center rounded text-brand-slate-500 hover:text-red-600 sm:h-8 sm:w-8">
        <Trash2 className="h-4 w-4" />
      </button>
    </li>
  )
}

export default function PracticeSessionPage() {
  const { id = '' } = useParams()
  const refresh = useRefresh(id)
  const q = useQuery({ queryKey: ['practice', id], queryFn: () => getPractice(id), staleTime: 15_000 })
  const del = useMutation({ mutationFn: (shotId: string) => deletePracticeShot(id, shotId), onSuccess: refresh })

  if (q.isLoading) return <div className="space-y-3"><Skeleton className="h-10 w-64" /><Skeleton className="h-48" /></div>
  if (q.isError || !q.data) return <Alert variant="error" title="Session not found"><Link to="/sessions" className="underline">Back to sessions</Link></Alert>
  const { session, shots, clipCount } = q.data
  const range = session.type === 'range'
  const sg = range ? null : summarizeShortGame(shots)

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <p className="text-sm text-brand-slate-500"><Link to={range ? '/range' : '/short-game'} className="hover:underline">{range ? 'Range sessions' : 'Short game'}</Link></p>
        <h1 className="text-2xl font-bold">{range ? 'Range session' : 'Short game'} — {format(parseISO(session.sessionDate), 'MMM d, yyyy')}</h1>
        {session.intention && <p className="text-brand-slate-700 dark:text-brand-slate-100">{range ? 'Working on' : 'Focus'}: {session.intention}</p>}
        <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-brand-slate-500">
          <Badge variant="gray">{shots.length} shot{shots.length === 1 ? '' : 's'}</Badge>
          <span>{clipCount} clip{clipCount === 1 ? '' : 's'}</span>
          {range && <Link to="/compare" className="inline-flex min-h-11 items-center underline sm:min-h-0">Compare with course</Link>}
          <Link to={`/import?round=${session.id}`} className="inline-flex min-h-11 items-center gap-1 underline sm:min-h-0"><Upload className="h-4 w-4" aria-hidden /> Import clips</Link>
        </p>
      </div>

      {range ? <RangeEntry id={id} /> : <ShortGameEntry id={id} />}
      <Drafts id={id} />

      {!shots.length ? (
        <Card><EmptyState title="No shots yet" description="Add a shot above, or import clips with your commentary." /></Card>
      ) : range ? (
        groupByClub(shots).map((g) => (
          <Card key={g.club}>
            <h2 className="font-semibold">{g.club} <span className="font-normal text-brand-slate-500">({g.shots.length} shot{g.shots.length === 1 ? '' : 's'})</span></h2>
            <ul className="mt-1 divide-y divide-brand-slate-100 dark:divide-brand-slate-700">
              {g.shots.map((s) => <ShotRow key={s.id} s={s} kind="range" busy={del.isPending} onDelete={() => del.mutate(s.id)} />)}
            </ul>
          </Card>
        ))
      ) : (
        <>
          <Card className="space-y-4">
            {sg && sg.chipping.total > 0 && (
              <div>
                <h2 className="font-semibold">Chipping ({sg.chipping.total} shots)</h2>
                <ul className="mt-1 text-sm">{sg.chipping.rows.map((r) => <li key={`${r.club}-${r.yards}`}>{r.club} from {r.yards} yds: {r.shots} shot{r.shots === 1 ? '' : 's'}</li>)}</ul>
              </div>
            )}
            {sg && sg.putting.total > 0 && (
              <div>
                <h2 className="font-semibold">Putting ({sg.putting.total} putts)</h2>
                <ul className="mt-1 text-sm">{sg.putting.rows.map((r) => <li key={r.label}>{r.label}: {r.shots} shot{r.shots === 1 ? '' : 's'} · Made {r.made} ({r.pct}%)</li>)}</ul>
              </div>
            )}
          </Card>
          <Card>
            <h2 className="font-semibold">All shots</h2>
            <ul className="mt-1 divide-y divide-brand-slate-100 dark:divide-brand-slate-700">
              {shots.map((s) => <ShotRow key={s.id} s={s} kind="short_game" busy={del.isPending} onDelete={() => del.mutate(s.id)} />)}
            </ul>
          </Card>
        </>
      )}
    </div>
  )
}
