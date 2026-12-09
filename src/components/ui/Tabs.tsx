import { KeyboardEvent } from 'react'
import { cn } from '@/lib/utils'

export interface TabItem {
  id: string
  label: string
  count?: number
}

export interface TabsProps {
  tabs: TabItem[]
  active: string
  onChange: (id: string) => void
  className?: string
}

export function Tabs({ tabs, active, onChange, className }: TabsProps) {
  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    const i = tabs.findIndex((t) => t.id === active)
    const next = (i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length
    onChange(tabs[next].id)
    ;(e.currentTarget.querySelectorAll('[role="tab"]')[next] as HTMLElement)?.focus()
  }
  return (
    <div
      role="tablist"
      onKeyDown={onKeyDown}
      className={cn('flex gap-6 border-b border-brand-slate-100 dark:border-brand-slate-700', className)}
    >
      {tabs.map((t) => {
        const selected = t.id === active
        return (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(t.id)}
            className={cn(
              '-mb-px flex items-center gap-2 border-b-2 px-1 pb-3 text-sm font-medium transition-colors',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green-500',
              selected
                ? 'border-brand-green-500 text-brand-green-600 dark:text-brand-green-100'
                : 'border-transparent text-brand-slate-500 hover:text-brand-slate-900 dark:hover:text-white',
            )}
          >
            {t.label}
            {t.count !== undefined && (
              <span className="rounded-full bg-brand-slate-100 px-2 py-0.5 text-xs text-brand-slate-700 dark:bg-brand-slate-700 dark:text-brand-slate-100">
                {t.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
