import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Badge, Button, Card } from '@/components/ui'
import { ApiError } from '@/lib/api'
import { CLUBS } from '@/lib/clubs'
import { HIGH_CONFIDENCE, confirmDraft, getDrafts, type DraftShot } from '@/lib/clipApi'
import { LIE_LABELS, RESULT_LABELS } from '@/lib/roundApi'

const field = 'h-9 w-full rounded-md border border-brand-slate-200 bg-white px-2 text-sm dark:border-brand-slate-600 dark:bg-brand-slate-800'

function DraftRow({ d, onChanged }: { d: DraftShot; onChanged: () => void }) {
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ text: string; overwrite?: boolean } | null>(null)
  const [hole, setHole] = useState(d.holeNumber?.toString() ?? '')
  const [shot, setShot] = useState(d.shotNumber?.toString() ?? '')
  const [club, setClub] = useState(d.club ?? '')
  const [dist, setDist] = useState(d.distanceYards?.toString() ?? '')
  const [lie, setLie] = useState(d.lie ?? '')
  const [result, setResult] = useState(d.shotResult ?? '')
  const low = (d.confidence ?? 0) < HIGH_CONFIDENCE

  const act = async (action: 'confirm' | 'discard', overwrite = false) => {
    setBusy(true)
    setMsg(null)
    try {
      await confirmDraft(d.id, action === 'discard' ? { action } : {
        action,
        holeNumber: hole ? Number(hole) : null,
        shotNumber: shot ? Number(shot) : null,
        club: club || null,
        distanceYards: dist === '' ? null : Number(dist),
        lie: lie || null,
        shotResult: result || null,
        overwrite,
      })
      onChanged()
    } catch (e) {
      setBusy(false)
      if (e instanceof ApiError && e.code === 'SHOT_CONFLICT') setMsg({ text: 'A shot is already saved at this hole and shot number. Replace it with the voice version?', overwrite: true })
      else setMsg({ text: e instanceof ApiError ? e.message : 'Could not save.' })
    }
  }

  const summary = [d.club, d.distanceYards !== null ? `${d.distanceYards} yds` : null, d.lie ? LIE_LABELS[d.lie] : null, d.shotResult ? `→ ${RESULT_LABELS[d.shotResult]}` : null].filter(Boolean).join(' · ')
  return (
    <div className="space-y-2 rounded-lg border border-brand-slate-200 p-3 dark:border-brand-slate-600">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="font-medium">{d.holeNumber ? `Hole ${d.holeNumber}` : 'Hole ?'} · Shot {d.shotNumber ?? '?'}{d.clipFilename ? ` (${d.clipFilename})` : ''}</span>
        <Badge variant={low ? 'amber' : 'green'}>{Math.round((d.confidence ?? 0) * 100)}%{low ? ' · check' : ''}</Badge>
      </div>
      <p className="text-sm">{summary || 'Nothing recognised'}</p>
      {(d.conditions?.length || d.swingThoughts) && (
        <p className="text-xs text-brand-slate-500">{d.conditions?.join(', ')}{d.conditions?.length && d.swingThoughts ? ' · ' : ''}{d.swingThoughts ? `"${d.swingThoughts}"` : ''}</p>
      )}
      {editing && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <input className={field} type="number" min={1} max={18} placeholder="Hole" aria-label="Hole" value={hole} onChange={(e) => setHole(e.target.value)} />
          <input className={field} type="number" min={1} max={20} placeholder="Shot #" aria-label="Shot number" value={shot} onChange={(e) => setShot(e.target.value)} />
          <select className={field} aria-label="Club" value={club} onChange={(e) => setClub(e.target.value)}>
            <option value="">Club</option>
            {CLUBS.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <input className={field} type="number" min={0} max={700} placeholder="Yards" aria-label="Yards" value={dist} onChange={(e) => setDist(e.target.value)} />
          <select className={field} aria-label="Lie" value={lie} onChange={(e) => setLie(e.target.value)}>
            <option value="">Lie</option>
            {Object.entries(LIE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <select className={field} aria-label="Result" value={result} onChange={(e) => setResult(e.target.value)}>
            <option value="">Result</option>
            {Object.entries(RESULT_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
      )}
      {msg && <Alert variant={msg.overwrite ? 'warning' : 'error'}>{msg.text}</Alert>}
      <div className="flex flex-wrap gap-2">
        {msg?.overwrite ? <Button size="sm" loading={busy} onClick={() => act('confirm', true)}>Replace</Button> : <Button size="sm" loading={busy} onClick={() => act('confirm')}>Save shot</Button>}
        <Button size="sm" variant="secondary" disabled={busy} onClick={() => setEditing((v) => !v)}>{editing ? 'Done editing' : 'Edit'}</Button>
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => act('discard')}>Discard</Button>
      </div>
    </div>
  )
}

export default function VoiceReviewPanel({ sessionId }: { sessionId: string }) {
  const qc = useQueryClient()
  const drafts = useQuery({ queryKey: ['drafts', sessionId], queryFn: () => getDrafts(sessionId) })
  const [note, setNote] = useState<string | null>(null)
  const changed = () => {
    void qc.invalidateQueries({ queryKey: ['drafts', sessionId] })
    void qc.invalidateQueries({ queryKey: ['round', sessionId] })
  }
  const list = drafts.data?.drafts ?? []
  if (list.length === 0) return null
  const ready = list.filter((d) => (d.confidence ?? 0) >= HIGH_CONFIDENCE && d.holeNumber && d.shotNumber)

  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Voice-extracted shots ({list.length}): review before saving</h2>
        {ready.length > 0 && (
          <Button size="sm" onClick={async () => {
            let skipped = 0
            for (const d of ready) await confirmDraft(d.id, { action: 'confirm' }).catch(() => { skipped++ })
            setNote(skipped ? `${skipped} shot${skipped === 1 ? '' : 's'} need a closer look (conflicts or missing data) and were left for review.` : null)
            changed()
          }}>Save all high-confidence shots ({ready.length})</Button>
        )}
      </div>
      {note && <Alert variant="info">{note}</Alert>}
      {list.map((d) => <DraftRow key={d.id} d={d} onChanged={changed} />)}
    </Card>
  )
}
