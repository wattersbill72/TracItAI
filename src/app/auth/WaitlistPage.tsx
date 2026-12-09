import { Card } from '@/components/ui'
import WaitlistForm from '@/components/WaitlistForm'

export default function WaitlistPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <Card padding="lg">
        <WaitlistForm heading="Join the waitlist" />
      </Card>
    </div>
  )
}
