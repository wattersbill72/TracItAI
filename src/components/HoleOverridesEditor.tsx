import { useState } from 'react'
import { Button, Input, Modal } from '@/components/ui'
import { cn } from '@/lib/utils'
import { OVERRIDE_LABELS, type HoleOverride, type HoleOverrideType } from '@/lib/sessionApi'

export interface HoleOverridesEditorProps {
  holeCount: number
  value: HoleOverride[]
  onChange: (next: HoleOverride[]) => void
}

/** Collapsible "Hole conditions" section. Controlled; persist with saveHoleOverrides once the session exists. */
export default function HoleOverridesEditor({ holeCount, value, onChange }: HoleOverridesEditorProps) {
  const [editing, setEditing] = useState<number | null>(null)
  const [type, setType] = useState<HoleOverrideType>('tee_under_repair')
  const [note, setNote] = useState('')

  const byHole = new Map(value.map((o) => [o.holeNumber, o]))

  function open(hole: number) {
    const existing = byHole.get(hole)
    setType(existing?.type ?? 'tee_under_repair')
    setNote(existing?.note ?? '')
    setEditing(hole)
  }

  function save() {
    if (editing === null) return
    const next = value.filter((o) => o.holeNumber !== editing)
    next.push({ holeNumber: editing, type, ...(note.trim() && { note: note.trim() }) })
    onChange(next.sort((a, b) => a.holeNumber - b.holeNumber))
    setEditing(null)
  }

  function clear() {
    onChange(value.filter((o) => o.holeNumber !== editing))
    setEditing(null)
  }

  return (
    <details className="rounded-lg border border-brand-slate-100 p-4 dark:border-brand-slate-700">
      <summary className="cursor-pointer text-sm font-medium">
        Hole conditions {value.length > 0 && <span className="text-brand-slate-500">({value.length} flagged)</span>}
      </summary>
      <p className="mt-2 text-xs text-brand-slate-500">Flags apply to this session only; the saved course is not changed.</p>
      <div className="mt-3 grid grid-cols-6 gap-2 sm:grid-cols-9">
        {Array.from({ length: holeCount }, (_, i) => i + 1).map((n) => {
          const o = byHole.get(n)
          return (
            <button
              key={n}
              type="button"
              onClick={() => open(n)}
              aria-label={`Hole ${n}${o ? `, ${OVERRIDE_LABELS[o.type]}` : ''}`}
              className={cn(
                'h-11 rounded-lg border text-sm font-medium focus-visible:outline-2 focus-visible:outline-brand-green-500',
                o
                  ? 'border-brand-gold-500 bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-100'
                  : 'border-brand-slate-100 dark:border-brand-slate-500',
              )}
            >
              {n}
              {o && <span aria-hidden> ✱</span>}
            </button>
          )
        })}
      </div>
      <Modal open={editing !== null} onClose={() => setEditing(null)} title={`Hole ${editing ?? ''} conditions`} size="sm">
        <div className="space-y-3">
          <fieldset className="space-y-2">
            <legend className="sr-only">Condition</legend>
            {(Object.keys(OVERRIDE_LABELS) as HoleOverrideType[]).map((t) => (
              <label key={t} className="flex items-center gap-2 text-sm">
                <input type="radio" name="override-type" checked={type === t} onChange={() => setType(t)} />
                {OVERRIDE_LABELS[t]}
              </label>
            ))}
          </fieldset>
          <Input
            label={type === 'custom_note' ? 'Note (required)' : 'Note (optional)'}
            maxLength={200}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="flex justify-between gap-2">
            <Button variant="ghost" onClick={clear} disabled={!byHole.has(editing ?? -1)}>
              Clear
            </Button>
            <Button onClick={save} disabled={type === 'custom_note' && !note.trim()}>
              Save
            </Button>
          </div>
        </div>
      </Modal>
    </details>
  )
}
