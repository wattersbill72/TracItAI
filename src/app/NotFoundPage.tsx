import { Link } from 'react-router-dom'
import { Button } from '@/components/ui'

export default function NotFoundPage() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-24 text-center">
      <p className="text-5xl font-bold text-brand-green-500">404</p>
      <h1 className="text-xl font-semibold">Page not found</h1>
      <p className="text-sm text-brand-slate-500">That page does not exist or was moved.</p>
      <Link to="/">
        <Button>Go home</Button>
      </Link>
    </div>
  )
}
