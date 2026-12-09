import { Link, Outlet } from 'react-router-dom'
import { Logo } from './AppShell'
import { Button } from '@/components/ui'

export default function PublicShell() {
  return (
    <div className="min-h-screen">
      <header className="border-b border-brand-slate-100 dark:border-brand-slate-700">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4">
          <Link to="/" className="focus-visible:outline-2 focus-visible:outline-brand-green-500">
            <Logo />
          </Link>
          <Link to="/login">
            <Button variant="secondary" size="sm">
              Login
            </Button>
          </Link>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  )
}
