import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, MapPin } from 'lucide-react'
import { Alert, Button } from '@/components/ui'
import { ApiError } from '@/lib/api'
import { distanceYards } from '@/lib/geo'
import { bestFix, clearMark, getMarks, saveMark, type HoleMark } from '@/lib/marksApi'

type Kind = 'tee' | 'green'

/** One-tap GPS marking of a hole's tee box and green (issue 058). `compact` is a single row for tables. */
export default function HoleMarker({ courseId, hole, teeName, compact = false }: { courseId: string; hole: number; teeName?: string | null; compact?: boolean }) {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['marks', courseId], queryFn: () => getMarks(courseId), staleTime: 60_000 })
  const [busy, setBusy] = useState<Kind | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)

  const marks = q.data?.marks ?? []
  const find = (kind: Kind): HoleMark | undefined => marks.find((m) => m.hole === hole && m.kind === kind && (kind === 'green' || m.teeName.toLowerCase() === (teeName ?? '').toLowerCase()))
  const tee = find('tee')
  const green = find('green')
  const yards = tee && green ? Math.round(distanceYards(tee, green)) : null

  async function mark(kind: Kind) {
    setError(null)
    setNote(null)
    setBusy(kind)
    try {
      const fix = await bestFix()
      const r = await saveMark(courseId, { hole, kind, teeName: kind === 'tee' ? teeName ?? undefined : undefined, ...fix })
      qc.setQueryData(['marks', courseId], r)
      setNote(`${kind === 'tee' ? 'Tee' : 'Green'} marked (±${Math.round(fix.accuracyM)} m)`)
    } catch (e) {
      setError(e instanceof ApiError || e instanceof Error ? e.message : 'Could not save the mark.')
    } finally {
      setBusy(null)
    }
  }

  async function clear(kind: Kind) {
    setError(null)
    try {
      qc.setQueryData(['marks', courseId], await clearMark(courseId, hole, kind, kind === 'tee' ? teeName ?? undefined : undefined))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not clear the mark.')
    }
  }

  const status = (m: HoleMark | undefined) => (m ? (m.source === 'own' ? 'yours' : `shared by ${m.users}`) : 'not marked')
  const button = (kind: Kind, label: string, m: HoleMark | undefined) => (
    <Button size="sm" variant={m ? 'secondary' : 'primary'} loading={busy === kind} disabled={!!busy} onClick={() => void mark(kind)} aria-label={`${m ? 'Re-mark' : 'Mark'} ${label.toLowerCase()} for hole ${hole}`}>
      {m ? <Check className="h-4 w-4" /> : <MapPin className="h-4 w-4" />} {m ? `${label} ✓` : `Mark ${label.toLowerCase()}`}
    </Button>
  )

  if (compact)
    return (
      <div className="flex flex-wrap items-center gap-1">
        {teeName && button('tee', 'Tee', tee)}
        {button('green', 'Green', green)}
        {error && <span className="text-xs text-red-600">{error}</span>}
      </div>
    )

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {teeName && button('tee', 'Tee', tee)}
        {button('green', 'Green', green)}
        {yards !== null && <span className="text-sm text-brand-slate-500">GPS length {yards} yds</span>}
      </div>
      <p className="text-xs text-brand-slate-500">
        Tee: {teeName ? status(tee) : 'choose a tee'} · Green: {status(green)}
        {tee?.source === 'own' && <button type="button" className="ml-2 underline" onClick={() => void clear('tee')}>clear tee</button>}
        {green?.source === 'own' && <button type="button" className="ml-2 underline" onClick={() => void clear('green')}>clear green</button>}
      </p>
      {note && <p className="text-xs text-brand-green-700">{note}</p>}
      {error && <Alert variant="warning">{error}</Alert>}
    </div>
  )
}
