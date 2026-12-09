import { useState } from 'react'
import { Check, X } from 'lucide-react'
import { Badge, Button, Card, ConfidenceBar } from '@/components/ui'
import { autoSource, tagLabel } from '@/lib/tags'
import { bulkConfirm, setTagConfirmed, type TagDto } from '@/lib/shotApi'
import { trackEvent } from '@/lib/telemetry'
import { cn } from '@/lib/utils'

const GROUPS: { id: string; label: string; match: (t: TagDto) => boolean }[] = [
  { id: 'ball_flight', label: 'Ball flight', match: (t) => t.category === 'ball_flight' },
  { id: 'setup', label: 'Setup', match: (t) => t.category === 'setup' },
  { id: 'mechanics', label: 'Mechanics', match: (t) => t.category === 'mechanics' },
  { id: 'other', label: 'Voice and other', match: (t) => !['ball_flight', 'setup', 'mechanics'].includes(t.category) },
]
const TONE = { teal: 'green', purple: 'purple', blue: 'blue', amber: 'amber', gray: 'gray' } as const

export default function AutoTagPanel({ tags, onChanged }: { tags: TagDto[]; onChanged: () => void }) {
  const auto = tags.filter((t) => t.source !== 'user')
  const [busy, setBusy] = useState<string | null>(null)
  if (auto.length === 0) return null
  const pending = auto.filter((t) => t.userConfirmed === null)
  const accepted = auto.filter((t) => t.userConfirmed === true)

  const decide = async (t: TagDto, yes: boolean) => {
    setBusy(t.id)
    try {
      await setTagConfirmed(t.id, yes)
      void trackEvent(yes ? 'tag.confirmed' : 'tag.rejected', { tagKey: t.tagKey, source: t.source })
      onChanged()
    } finally {
      setBusy(null)
    }
  }

  return (
    <Card className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">Auto-detected {pending.length > 0 && <span className="text-sm font-normal text-brand-slate-500">({pending.length} to review)</span>}</h2>
        {pending.length > 0 && (
          <Button size="sm" variant="secondary" onClick={async () => { await bulkConfirm(pending.map((t) => t.id), true); onChanged() }}>Accept all</Button>
        )}
      </div>
      {pending.length === 0 && accepted.length > 0 && (
        <p className="text-sm text-brand-slate-500">Accepted: {accepted.map((t) => tagLabel(t.tagKey)).join(', ')}</p>
      )}
      {GROUPS.map((g) => {
        const rows = auto.filter(g.match)
        if (!rows.length) return null
        return (
          <div key={g.id} className="space-y-1">
            <p className="text-xs font-medium uppercase tracking-wide text-brand-slate-500">{g.label}</p>
            {rows.map((t) => {
              const src = autoSource(t.source, t.category, t.tagKey)
              const rejected = t.userConfirmed === false
              const ok = t.userConfirmed === true
              return (
                <div
                  key={t.id}
                  className={cn(
                    'grid grid-cols-[1fr_auto] items-center gap-2 rounded-lg border px-3 py-2 text-sm sm:grid-cols-[1.2fr_1fr_auto_1.2fr_auto]',
                    ok && 'border-brand-green-200 bg-brand-green-50 dark:bg-brand-green-900',
                    rejected && 'border-dashed opacity-50',
                    !ok && !rejected && 'border-brand-slate-200 dark:border-brand-slate-600',
                  )}
                >
                  <span className={cn('font-medium', ok && 'text-brand-green-700 dark:text-brand-green-100')}>{tagLabel(t.tagKey)}</span>
                  <span className="hidden text-brand-slate-500 sm:block">{t.measuredValue ?? ''}</span>
                  <Badge variant={TONE[src.tone]}>{src.label}</Badge>
                  <ConfidenceBar className="hidden sm:flex" value={(t.confidence ?? 0) * 100} />
                  <span className="flex gap-1">
                    <button type="button" aria-label={`Accept ${tagLabel(t.tagKey)}`} disabled={busy === t.id} onClick={() => decide(t, true)} className={cn('rounded p-1.5 hover:bg-brand-green-100', ok && 'text-brand-green-600')}><Check className="h-4 w-4" /></button>
                    <button type="button" aria-label={`Reject ${tagLabel(t.tagKey)}`} disabled={busy === t.id} onClick={() => decide(t, false)} className={cn('rounded p-1.5 hover:bg-red-100', rejected && 'text-red-600')}><X className="h-4 w-4" /></button>
                  </span>
                </div>
              )
            })}
          </div>
        )
      })}
    </Card>
  )
}
