import { useState } from 'react'
import { Card } from '@/components/ui'
import { TAG_TAXONOMY, categoryOf, recentTags, rememberTag, tagLabel } from '@/lib/tags'
import { addTag, removeTag, saveNotes, type TagDto } from '@/lib/shotApi'
import { cn } from '@/lib/utils'

export default function ManualTagPanel({ shotId, tags, notes, onChanged }: { shotId: string; tags: TagDto[]; notes: string | null; onChanged: () => void }) {
  const mine = new Map(tags.filter((t) => t.source === 'user').map((t) => [t.tagKey, t]))
  const [optimistic, setOptimistic] = useState<Record<string, boolean>>({})
  const [custom, setCustom] = useState('')
  const [note, setNote] = useState(notes ?? '')
  const [saved, setSaved] = useState(false)
  const recents = recentTags()
  const isOn = (key: string) => (key in optimistic ? optimistic[key] : mine.has(key))

  const toggle = async (category: string, key: string) => {
    const next = !isOn(key)
    setOptimistic((o) => ({ ...o, [key]: next }))
    try {
      if (next) {
        await addTag(shotId, category, key)
        rememberTag(key)
      } else {
        const existing = mine.get(key)
        if (existing) await removeTag(existing.id)
      }
      onChanged()
    } catch {
      setOptimistic((o) => ({ ...o, [key]: !next }))
    }
  }

  const addCustom = async () => {
    const key = custom.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40)
    if (!key) return
    setCustom('')
    await toggle(categoryOf(key) ?? 'custom', key)
  }

  const selected = [...new Set([...mine.keys(), ...Object.entries(optimistic).filter(([, v]) => v).map(([k]) => k)])].filter(isOn)
  const customKeys = [...new Set([...mine.keys(), ...Object.keys(optimistic)])].filter((k) => !categoryOf(k))

  return (
    <Card className="space-y-4">
      <h2 className="font-semibold">Tags and notes</h2>
      {TAG_TAXONOMY.map((g) => {
        const ordered = [...g.tags].sort((a, b) => (recents.indexOf(a) + 1 || 99) - (recents.indexOf(b) + 1 || 99))
        return (
          <div key={g.category} className="space-y-1.5">
            <p className="text-xs font-medium uppercase tracking-wide text-brand-slate-500">{g.label}</p>
            <div className="flex flex-wrap gap-1.5">
              {ordered.map((k) => (
                <button key={k} type="button" aria-pressed={isOn(k)} onClick={() => toggle(g.category, k)} className={cn('h-8 rounded-full border px-3 text-sm', isOn(k) ? 'border-brand-green-500 bg-brand-green-500 text-white' : 'border-brand-slate-200 hover:bg-brand-slate-100 dark:border-brand-slate-600 dark:hover:bg-brand-slate-700')}>
                  {tagLabel(k)}
                </button>
              ))}
            </div>
          </div>
        )
      })}
      <div className="space-y-1.5">
        <p className="text-xs font-medium uppercase tracking-wide text-brand-slate-500">Custom</p>
        <div className="flex flex-wrap gap-1.5">
          {customKeys.map((k) => (
            <button key={k} type="button" aria-pressed={isOn(k)} onClick={() => toggle('custom', k)} className={cn('h-8 rounded-full border px-3 text-sm', isOn(k) ? 'border-brand-green-500 bg-brand-green-500 text-white' : 'border-dashed border-brand-slate-300')}>{tagLabel(k)}</button>
          ))}
          <input
            aria-label="Add custom tag"
            className="h-8 w-40 rounded-full border border-brand-slate-200 bg-white px-3 text-sm dark:border-brand-slate-600 dark:bg-brand-slate-800"
            placeholder="+ custom tag"
            maxLength={40}
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addCustom()}
          />
        </div>
      </div>
      <p className="text-sm text-brand-slate-500">{selected.length ? selected.map(tagLabel).join(' · ') : 'No tags yet.'}</p>
      <div>
        <textarea
          aria-label="Shot note"
          rows={2}
          maxLength={280}
          className="w-full rounded-md border border-brand-slate-200 bg-white p-2 text-sm dark:border-brand-slate-600 dark:bg-brand-slate-800"
          placeholder="Note (280 characters)"
          value={note}
          onChange={(e) => { setNote(e.target.value); setSaved(false) }}
          onBlur={async () => { if (note !== (notes ?? '')) { await saveNotes(shotId, note); setSaved(true); onChanged() } }}
        />
        <p className="text-right text-xs text-brand-slate-500">{saved ? 'Saved · ' : ''}{note.length}/280</p>
      </div>
    </Card>
  )
}
