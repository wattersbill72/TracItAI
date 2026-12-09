import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'

// Placeholder nav; routes are added by later issues.
const NAV = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/rounds', label: 'Rounds' },
  { to: '/courses', label: 'Courses' },
  { to: '/practice', label: 'Practice' },
  { to: '/trends', label: 'Trends' },
]

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('text-lg font-bold tracking-tight text-brand-green-600 dark:text-brand-green-500', className)}>
      TracItAI
    </span>
  )
}

const linkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'rounded-lg px-3 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-brand-green-500',
    isActive
      ? 'bg-brand-green-50 text-brand-green-700 dark:bg-brand-green-900 dark:text-brand-green-100'
      : 'text-brand-slate-700 hover:bg-brand-slate-100 dark:text-brand-slate-100 dark:hover:bg-brand-slate-700',
  )

export default function AppShell() {
  const { user, logout } = useAuth()
  const onLogout = () => void logout()
  const [menuOpen, setMenuOpen] = useState(false)
  return (
    <div className="min-h-screen">
      <header className="border-b border-brand-slate-100 dark:border-brand-slate-700">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4">
          <div className="flex items-center gap-6">
            <Logo />
            <nav aria-label="Main" className="hidden gap-1 md:flex">
              {NAV.map((n) => (
                <NavLink key={n.to} to={n.to} className={linkClass}>
                  {n.label}
                </NavLink>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-3">
            {user && (
              <NavLink to="/settings" className={(o) => cn(linkClass(o), 'hidden md:block')}>
                {user.name}
              </NavLink>
            )}
            <Button variant="ghost" size="sm" onClick={onLogout} className="hidden md:inline-flex">
              Log out
            </Button>
            <button
              type="button"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((o) => !o)}
              className="rounded p-2 hover:bg-brand-slate-100 focus-visible:outline-2 focus-visible:outline-brand-green-500 md:hidden dark:hover:bg-brand-slate-700"
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
        {menuOpen && (
          <nav aria-label="Mobile" className="flex flex-col gap-1 px-4 pb-3 md:hidden">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} className={linkClass} onClick={() => setMenuOpen(false)}>
                {n.label}
              </NavLink>
            ))}
            {user && (
              <NavLink to="/settings" className={linkClass} onClick={() => setMenuOpen(false)}>
                Settings ({user.name})
              </NavLink>
            )}
            <Button variant="ghost" size="sm" onClick={onLogout} className="justify-start">
              Log out
            </Button>
          </nav>
        )}
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}
