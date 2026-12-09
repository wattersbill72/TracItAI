import { cn } from '@/lib/utils'
import { ProgressBar } from './ProgressBar'

export interface ConfidenceBarProps {
  /** 0–100 */
  value: number
  className?: string
}

export function ConfidenceBar({ value, className }: ConfidenceBarProps) {
  const color = value >= 75 ? 'green' : value >= 50 ? 'amber' : 'red'
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <ProgressBar value={value} color={color} size="sm" label="Confidence" className="flex-1" />
      <span className="w-10 text-right text-xs font-medium tabular-nums">{Math.round(value)}%</span>
    </div>
  )
}
