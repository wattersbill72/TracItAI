import { ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'
import { Spinner } from './Spinner'

const variants = {
  primary: 'bg-brand-green-500 text-white hover:bg-brand-green-600',
  secondary:
    'bg-white text-brand-green-600 border border-brand-green-500 hover:bg-brand-green-50 dark:bg-transparent dark:text-brand-green-100 dark:hover:bg-brand-green-900',
  ghost:
    'bg-transparent text-brand-slate-700 hover:bg-brand-slate-100 dark:text-brand-slate-100 dark:hover:bg-brand-slate-700',
  danger: 'bg-red-600 text-white hover:bg-red-700',
}
const sizes = { sm: 'h-8 px-3 text-sm', md: 'h-10 px-4 text-sm', lg: 'h-12 px-6 text-base' }

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof variants
  size?: keyof typeof sizes
  loading?: boolean
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  type = 'button',
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green-500',
        'disabled:cursor-not-allowed disabled:opacity-50',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {loading ? <Spinner size="sm" /> : children}
    </button>
  )
}
