import { ReactNode } from 'react'
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react'
import { cn } from '@/lib/utils'

const variants = {
  info: { style: 'border-blue-200 bg-blue-50 text-blue-900 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-100', Icon: Info },
  success: {
    style: 'border-brand-green-100 bg-brand-green-50 text-brand-green-900 dark:border-brand-green-700 dark:bg-brand-green-900 dark:text-brand-green-50',
    Icon: CheckCircle2,
  },
  warning: { style: 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100', Icon: AlertTriangle },
  error: { style: 'border-red-200 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-100', Icon: AlertCircle },
}

export interface AlertProps {
  variant?: keyof typeof variants
  title?: string
  children?: ReactNode
  onDismiss?: () => void
  className?: string
}

export function Alert({ variant = 'info', title, children, onDismiss, className }: AlertProps) {
  const { style, Icon } = variants[variant]
  return (
    <div
      role={variant === 'error' || variant === 'warning' ? 'alert' : 'status'}
      className={cn('flex gap-3 rounded-lg border p-4 text-sm', style, className)}
    >
      <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
      <div className="flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div>{children}</div>}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss"
          className="self-start rounded p-0.5 hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-brand-green-500 dark:hover:bg-white/10"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  )
}
