import { NavLink, Outlet } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { cn } from '@/lib/utils'
import { invitesQuery } from '@/app/admin/invitesQuery'

const ADMIN_NAV = [
  { to: '/admin', label: 'Dashboard', end: true },
  { to: '/admin/users', label: 'Users' },
  { to: '/admin/waitlist', label: 'Waitlist' },
  { to: '/admin/invites', label: 'Invites' },
  { to: '/admin/telemetry', label: 'Telemetry' },
]

/** Admin sidebar + Outlet. Nest as a layout route inside AppShell. */
export default function AdminShell() {
  const { data } = useQuery(invitesQuery)
  const pending = data?.invites.filter((i) => i.status === 'pending').length ?? 0
  return (
    <div className="flex flex-col gap-6 md:flex-row">
      <nav aria-label="Admin" className="flex gap-1 overflow-x-auto md:w-48 md:shrink-0 md:flex-col">
        {ADMIN_NAV.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.end}
            className={({ isActive }) =>
              cn(
                'whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-brand-green-500',
                isActive
                  ? 'bg-brand-green-50 text-brand-green-700 dark:bg-brand-green-900 dark:text-brand-green-100'
                  : 'text-brand-slate-700 hover:bg-brand-slate-100 dark:text-brand-slate-100 dark:hover:bg-brand-slate-700',
              )
            }
          >
            {n.label}
            {n.to === '/admin/invites' && pending > 0 && (
              <span className="ml-2 rounded-full bg-brand-gold-400 px-2 py-0.5 text-xs text-brand-slate-900">{pending}</span>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="min-w-0 flex-1">
        <Outlet />
      </div>
    </div>
  )
}
