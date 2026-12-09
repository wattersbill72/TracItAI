import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, Minus, Plus, Trash2 } from 'lucide-react'
import { Alert, Button, Card, EmptyState, ProgressBar } from '@/components/ui'
import PageSkeleton from '@/components/PageSkeleton'
import QueryError from '@/components/QueryError'
import ClubPicker from '@/components/rounds/ClubPicker'
import { rememberClub } from '@/lib/clubs'
import { ApiError } from '@/lib/api'
import {
  LIE_LABELS,
  RESULT_LABELS,
  getRound,
  saveHoleShotList,
  saveHoleSummary,
  type HoleSummaryDto,
  type RoundDetail,
  type RoundHole,
  type ShotDto,
  type ShotDraftInput,
} from '@/lib/roundApi'
import { trackEvent } from '@/lib/telemetry'
import { cn } from '@/lib/utils'

type Fairway = 'hit' | 'left' | 'right' | null
interface ShotDraft {
  shotNumber: number
  club: string | null
  lie: string
  /** Yards, or feet when lie is green (the API stores putts as feet / 3). */
  distance: string
  shotResult: string
  pinFeet: string
}

const toDraft = (s: ShotDto): ShotDraft => ({
  shotNumber: s.shotNumber,
  club: s.club,
  lie: s.lie ?? 'fairway',
  distance: s.distanceYards === null ? '' : String(s.lie === 'green' ? Math.round(s.distanceYards * 3) : Math.round(s.distanceYards)),
  shotResult: s.shotResult ?? '',
  pinFeet: s.pinDistanceFeet === null ? '' : String(s.pinDistanceFeet),
})

function toInput(d: ShotDraft): ShotDraftInput {
  const n = d.distance === '' ? null : Number(d.distance)
  const pin = d.pinFeet === '' ? null : Number(d.pinFeet)
  return {
    shotNumber: d.shotNumber,
    club: d.club,
    lie: d.lie,
    distanceYards: n === null || Number.isNaN(n) ? null : d.lie === 'green' ? Math.round((n / 3) * 10) / 10 : n,
    shotResult: d.shotResult || null,
    pinDistanceFeet: pin === null || Number.isNaN(pin) ? null : pin,
    entryMethod: 'form',
  }
}

function Choice<T extends string | number | boolean>({ options, value, onChange }: { options: [T, string][]; value: T | null; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map(([v, label]) => (
        <button
          key={String(v)}
          type="button"
          onClick={() => onChange(v)}
          className={cn(
            'h-10 min-w-11 rounded-md border px-3 text-sm',
            value === v ? 'border-brand-green-500 bg-brand-green-500 text-white' : 'border-brand-slate-200 hover:bg-brand-slate-100 dark:border-brand-slate-600 dark:hover:bg-brand-slate-700',
          )}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

function Stepper({ value, onChange, max = 10 }: { value: number; onChange: (n: number) => void; max?: number }) {
  return (
    <div className="flex items-center gap-3">
      <Button variant="secondary" size="md" aria-label="Decrease" onClick={() => onChange(Math.max(0, value - 1))}>
        <Minus className="h-4 w-4" />
      </Button>
      <span className="w-6 text-center text-lg font-semibold">{value}</span>
      <Button variant="secondary" size="md" aria-label="Increase" onClick={() => onChange(Math.min(max, value + 1))}>
        <Plus className="h-4 w-4" />
      </Button>
    </div>
  )
}

const selectCls = 'h-10 w-full rounded-md border border-brand-slate-200 bg-white px-2 text-sm dark:border-brand-slate-600 dark:bg-brand-slate-800'

function ShotRow({ shot, onChange, onRemove }: { shot: ShotDraft; onChange: (s: ShotDraft) => void; onRemove: () => void }) {
  const [pickingClub, setPickingClub] = useState(false)
  const green = shot.lie === 'green'
  return (
    <div className="space-y-2 rounded-lg border border-brand-slate-200 p-3 dark:border-brand-slate-600">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">Shot {shot.shotNumber}</span>
        <button type="button" aria-label={`Remove shot ${shot.shotNumber}`} onClick={onRemove} className="text-brand-slate-500 hover:text-red-600">
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <button type="button" onClick={() => setPickingClub((v) => !v)} className={cn(selectCls, 'text-left')}>
          {shot.club ?? 'Club'}
        </button>
        <select className={selectCls} aria-label="Lie" value={shot.lie} onChange={(e) => onChange({ ...shot, lie: e.target.value, distance: '' })}>
          {Object.entries(LIE_LABELS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        <input
          className={selectCls}
          type="number"
          inputMode="numeric"
          min={0}
          max={green ? 300 : 700}
          placeholder={green ? 'Feet to hole' : 'Yards to pin'}
          aria-label={green ? 'Feet to hole' : 'Yards to pin'}
          value={shot.distance}
          onChange={(e) => onChange({ ...shot, distance: e.target.value })}
        />
        <select className={selectCls} aria-label="Result" value={shot.shotResult} onChange={(e) => onChange({ ...shot, shotResult: e.target.value })}>
          <option value="">Result</option>
          {Object.entries(RESULT_LABELS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </div>
      {!green && (
        <input
          type="range"
          min={0}
          max={300}
          step={5}
          aria-label="Distance slider (yards)"
          className="w-full accent-brand-green-500"
          value={Math.min(300, Number(shot.distance) || 0)}
          onChange={(e) => onChange({ ...shot, distance: e.target.value })}
        />
      )}
      {shot.shotResult === 'green' && (
        <input
          className={selectCls}
          type="number"
          inputMode="numeric"
          min={0}
          max={300}
          placeholder="Feet to hole after this shot"
          aria-label="Feet to hole after this shot"
          value={shot.pinFeet}
          onChange={(e) => onChange({ ...shot, pinFeet: e.target.value })}
        />
      )}
      {pickingClub && (
        <ClubPicker
          value={shot.club}
          onPick={(c) => {
            onChange({ ...shot, club: c, lie: c === 'PT' ? 'green' : shot.lie })
            setPickingClub(false)
          }}
        />
      )}
    </div>
  )
}

function HoleForm({
  hole,
  summary,
  shots,
  stay,
  onStay,
  saving,
  error,
  onSave,
}: {
  hole: RoundHole
  summary: HoleSummaryDto | undefined
  shots: ShotDto[]
  stay: boolean
  onStay: (v: boolean) => void
  saving: boolean
  error: string | null
  onSave: (summary: HoleSummaryDto, shots: ShotDraft[]) => void
}) {
  const [score, setScore] = useState<number | null>(summary?.score ?? null)
  const [fairway, setFairway] = useState<Fairway>(
    summary?.fairwayHit === true ? 'hit' : summary?.fairwayHit === false ? (summary.fairwayMissDirection ?? null) : null,
  )
  const [gir, setGir] = useState<boolean | null>(summary?.gir ?? null)
  const [putts, setPutts] = useState(summary?.putts ?? 0)
  const [penalty, setPenalty] = useState(summary?.penaltyStrokes ?? 0)
  const [notes, setNotes] = useState(summary?.notes ?? '')
  const [drafts, setDrafts] = useState<ShotDraft[]>(shots.map(toDraft))
  const [showShots, setShowShots] = useState(shots.length > 0)

  const base = Math.max(1, hole.par - 2)
  const scores = Array.from({ length: Math.max(hole.par + 5, score ?? 0) - base + 1 }, (_, i) => base + i)
  const addShot = () => {
    const n = drafts.length + 1
    const first = n === 1
    setDrafts([...drafts, { shotNumber: n, club: null, lie: first ? 'tee' : 'fairway', distance: first && hole.yards ? String(hole.yards) : '', shotResult: '', pinFeet: '' }])
  }
  const puttsTooHigh = score !== null && putts > score

  return (
    <div className="space-y-5">
      <div>
        <p className="mb-1.5 text-sm font-medium">Score</p>
        <Choice options={scores.map((n): [number, string] => [n, String(n)])} value={score} onChange={setScore} />
      </div>
      {hole.par !== 3 && (
        <div>
          <p className="mb-1.5 text-sm font-medium">Fairway</p>
          <Choice<'hit' | 'left' | 'right'>
            options={[['hit', 'Hit'], ['left', '← Left'], ['right', 'Right →']]}
            value={fairway}
            onChange={setFairway}
          />
        </div>
      )}
      <div>
        <p className="mb-1.5 text-sm font-medium">Green in regulation</p>
        <Choice<boolean> options={[[true, 'Yes'], [false, 'No']]} value={gir} onChange={setGir} />
      </div>
      <div className="flex flex-wrap gap-8">
        <div>
          <p className="mb-1.5 text-sm font-medium">Putts</p>
          <Stepper value={putts} onChange={setPutts} />
        </div>
        <div>
          <p className="mb-1.5 text-sm font-medium">Penalty strokes</p>
          <Stepper value={penalty} onChange={setPenalty} />
        </div>
      </div>

      <div>
        <button type="button" className="text-sm font-medium text-brand-green-600" onClick={() => setShowShots((v) => !v)}>
          {showShots ? '▼' : '▶'} Shots (optional, needed for strokes gained)
        </button>
        {showShots && (
          <div className="mt-2 space-y-2">
            {drafts.map((d, i) => (
              <ShotRow
                key={d.shotNumber}
                shot={d}
                onChange={(s) => setDrafts(drafts.map((x, j) => (j === i ? s : x)))}
                onRemove={() => setDrafts(drafts.filter((_, j) => j !== i).map((x, j) => ({ ...x, shotNumber: j + 1 })))}
              />
            ))}
            <Button variant="secondary" size="sm" onClick={addShot} disabled={drafts.length >= 20}>
              + Add shot
            </Button>
          </div>
        )}
      </div>

      <textarea
        className="w-full rounded-md border border-brand-slate-200 bg-white p-2 text-sm dark:border-brand-slate-600 dark:bg-brand-slate-800"
        rows={2}
        maxLength={500}
        placeholder="Notes (optional)"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />
      {puttsTooHigh && <Alert variant="warning">Putts exceed the score.</Alert>}
      {error && <Alert variant="error">{error}</Alert>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={stay} onChange={(e) => onStay(e.target.checked)} />
          Stay on this hole after saving
        </label>
        <Button
          loading={saving}
          disabled={score === null || puttsTooHigh}
          onClick={() =>
            onSave(
              {
                holeNumber: hole.number,
                par: hole.par,
                score,
                fairwayHit: hole.par === 3 || fairway === null ? null : fairway === 'hit',
                fairwayMissDirection: fairway === 'left' || fairway === 'right' ? fairway : null,
                gir,
                putts,
                penaltyStrokes: penalty,
                notes: notes.trim() || null,
              },
              drafts,
            )
          }
        >
          Save hole →
        </Button>
      </div>
    </div>
  )
}

export default function EnterShotsPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const qc = useQueryClient()
  const [stay, setStay] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const round = useQuery({ queryKey: ['round', id], queryFn: () => getRound(id), retry: false })

  const save = useMutation({
    mutationFn: async ({ hole, summary, drafts }: { hole: RoundHole; summary: HoleSummaryDto; drafts: ShotDraft[] }) => {
      // Shots first, so the summary's score recalculation sees them.
      await saveHoleShotList(id, hole.number, drafts.map(toInput))
      await saveHoleSummary(id, hole.number, {
        score: summary.score ?? 1,
        fairwayHit: summary.fairwayHit,
        fairwayMissDirection: summary.fairwayMissDirection,
        gir: summary.gir,
        putts: summary.putts,
        penaltyStrokes: summary.penaltyStrokes,
        notes: summary.notes,
      })
      drafts.forEach((d) => d.club && rememberClub(d.club))
    },
  })

  if (round.isPending) return <PageSkeleton />
  if (round.isError || !round.data) {
    return <QueryError error={round.error} subject="Round" onRetry={() => void round.refetch()} back={{ label: 'Back to dashboard', onClick: () => navigate('/dashboard') }} />
  }
  const data: RoundDetail = round.data
  if (data.holes.length === 0) return <EmptyState title="No hole data" description="This round has no course tee attached." />

  const holeNo = Math.min(data.holes.length, Math.max(1, Number(params.get('hole')) || data.holeSummaries.length + 1))
  const hole = data.holes[holeNo - 1]
  const goto = (n: number) => {
    setError(null)
    setParams({ hole: String(n) }, { replace: true })
  }
  const done = data.holeSummaries.filter((h) => h.score !== null).length
  const override = data.overrides.find((o) => o.holeNumber === holeNo)

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <p className="text-sm text-brand-slate-500">{data.session.courseName} · {data.session.sessionDate}</p>
        <ProgressBar value={(done / data.holes.length) * 100} label="Holes entered" className="mt-2" />
        <p className="mt-1 text-xs text-brand-slate-500">{done} of {data.holes.length} holes entered</p>
      </div>
      <Card>
        <div className="mb-4 flex items-center justify-between gap-2">
          <Button variant="ghost" size="sm" aria-label="Previous hole" disabled={holeNo === 1} onClick={() => goto(holeNo - 1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <div className="text-center">
            <h1 className="text-lg font-semibold">Hole {holeNo} of {data.holes.length}</h1>
            <p className="text-sm text-brand-slate-500">Par {hole.par}{hole.yards ? ` · ${hole.yards} yards` : ''}</p>
          </div>
          <select
            aria-label="Jump to hole"
            className="h-9 rounded-md border border-brand-slate-200 bg-white px-2 text-sm dark:border-brand-slate-600 dark:bg-brand-slate-800"
            value={holeNo}
            onChange={(e) => goto(Number(e.target.value))}
          >
            {data.holes.map((h) => (
              <option key={h.number} value={h.number}>
                {h.number}{data.holeSummaries.some((s) => s.holeNumber === h.number && s.score !== null) ? ' ✓' : ''}
              </option>
            ))}
          </select>
          <Button variant="ghost" size="sm" aria-label="Next hole" disabled={holeNo === data.holes.length} onClick={() => goto(holeNo + 1)}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
        {override && <Alert variant="info" className="mb-4">Flagged for this round: {override.type.replace(/_/g, ' ')}{override.note ? ` (${override.note})` : ''}</Alert>}
        <HoleForm
          key={`${holeNo}-${round.dataUpdatedAt}`}
          hole={hole}
          summary={data.holeSummaries.find((s) => s.holeNumber === holeNo)}
          shots={data.shots.filter((s) => s.holeNumber === holeNo)}
          stay={stay}
          onStay={setStay}
          saving={save.isPending}
          error={error}
          onSave={(summary, drafts) => {
            setError(null)
            save.mutate(
              { hole, summary, drafts },
              {
                onSuccess: async () => {
                  const fresh = await qc.fetchQuery({ queryKey: ['round', id], queryFn: () => getRound(id), staleTime: 0 })
                  const entered = fresh.holeSummaries.filter((h) => h.score !== null).length
                  if (entered === fresh.holes.length && done < fresh.holes.length) void trackEvent('round.shot_entry_form', { holes: entered })
                  if (!stay && holeNo < data.holes.length) goto(holeNo + 1)
                  else if (!stay && entered === fresh.holes.length) navigate(`/rounds/${id}`)
                },
                onError: (e) => setError(e instanceof ApiError ? e.message : 'Could not save this hole. Try again.'),
              },
            )
          }}
        />
      </Card>
    </div>
  )
}
