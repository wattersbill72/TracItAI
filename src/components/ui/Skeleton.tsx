import { cn } from '@/lib/utils'

/** Loading placeholder; give it the size of the content it stands in for. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('animate-pulse rounded bg-brand-slate-100 dark:bg-brand-slate-700', className)} />
}
