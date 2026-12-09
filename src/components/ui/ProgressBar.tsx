import { cn } from '@/lib/utils'

const colors = { green: 'bg-brand-green-500', amber: 'bg-brand-gold-400', red: 'bg-red-500', blue: 'bg-blue-500' }
const sizes = { sm: 'h-1.5', md: 'h-3' }

export interface ProgressBarProps {
  value: number
  color?: keyof typeof colors
  size?: keyof typeof sizes
  className?: string
  label?: string
}

export function ProgressBar({ value, color = 'green', size = 'md', className, label }: ProgressBarProps) {
  const v = Math.min(100, Math.max(0, value))
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v)}
      aria-label={label}
      className={cn('w-full overflow-hidden rounded-full bg-brand-slate-100 dark:bg-brand-slate-700', sizes[size], className)}
    >
      <div className={cn('h-full rounded-full transition-all', colors[color])} style={{ width: `${v}%` }} />
    </div>
  )
}
