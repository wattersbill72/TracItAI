import { Skeleton } from '@/components/ui'

/** Placeholder for a page that is still loading: a heading and a few cards. */
export default function PageSkeleton({ cards = 3 }: { cards?: number }) {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-8 w-56" />
      {Array.from({ length: cards }, (_, i) => <Skeleton key={i} className="h-24" />)}
    </div>
  )
}
