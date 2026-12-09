import { EmptyState } from '@/components/ui'
import { Construction } from 'lucide-react'

export default function ComingSoon({ title = 'Coming soon' }: { title?: string }) {
  return (
    <EmptyState
      icon={<Construction />}
      title={title}
      description="This part of TracItAI is not built yet."
    />
  )
}
