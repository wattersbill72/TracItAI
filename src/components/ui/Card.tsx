import { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

const paddings = { sm: 'p-3', md: 'p-5', lg: 'p-8' }

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  padding?: keyof typeof paddings
  hover?: boolean
}

export function Card({ padding = 'md', hover = false, className, children, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-xl border border-brand-slate-100 bg-white shadow-sm',
        'dark:border-brand-slate-700 dark:bg-brand-slate-900',
        hover && 'transition-shadow hover:shadow-md',
        paddings[padding],
        className,
      )}
      {...props}
    >
      {children}
    </div>
  )
}
