import { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

const variants = {
  green: 'bg-brand-green-50 text-brand-green-700 dark:bg-brand-green-900 dark:text-brand-green-100',
  blue: 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-200',
  amber: 'bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-200',
  red: 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-200',
  purple: 'bg-purple-50 text-purple-700 dark:bg-purple-950 dark:text-purple-200',
  gray: 'bg-brand-slate-100 text-brand-slate-700 dark:bg-brand-slate-700 dark:text-brand-slate-100',
}
const sizes = { sm: 'px-2 py-0.5 text-xs', md: 'px-2.5 py-1 text-sm' }

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: keyof typeof variants
  size?: keyof typeof sizes
}

export function Badge({ variant = 'gray', size = 'sm', className, children, ...props }: BadgeProps) {
  return (
    <span
      className={cn('inline-flex items-center rounded-full font-medium', variants[variant], sizes[size], className)}
      {...props}
    >
      {children}
    </span>
  )
}
