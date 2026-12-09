import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Ellipsis, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Settings, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/hooks/useAuth'
import { invitesQuery } from '@/app/admin/invitesQuery'
import { MOBILE_TABS, NAV_SECTIONS, isActive, type NavItem } from './nav'

const COLLAPSE_KEY = 'tracitai.sidebar.collapsed'

export function Logo({ className, children = 'TracItAI' }: { className?: string; children?: string }) {
  return (
    <span className={cn('text-lg font-bold tracking-tight text-brand-green-600 dark:text-brand-green-500', className)}>
      {children}
    </span>
  )
}

const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green-500'

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('')
}

function useSections(isAdmin: boolean) {
  return NAV_SECTIONS.filter((s) => !s.adminOnly || isAdmin)
}

function SidebarLink({ item, badge, collapsed, onNavigate }: { item: NavItem; badge?: number; collapsed?: boolean; onNavigate?: () => void }) {
  const { pathname } = useLocation()
  const active = isActive(item, pathname)
  return (
    <Link
      to={item.to}
      onClick={onNavigate}
      title={collapsed ? item.label : undefined}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium',
        focus,
        active
          ? 'bg-brand-green-50 text-brand-green-700 dark:bg-brand-green-900 dark:text-brand-green-100'
          : 'text-brand-slate-700 hover:bg-brand-slate-100 dark:text-brand-slate-100 dark:hover:bg-brand-slate-700',
        collapsed && 'justify-center px-2',
      )}
    >
      <item.icon className="h-5 w-5 shrink-0" aria-hidden />
      {collapsed ? <span className="sr-only">{item.label}</span> : <span className="flex-1">{item.label}</span>}
      {!collapsed && badge ? (
        <span className="rounded-full bg-brand-gold-400 px-2 py-0.5 text-xs text-brand-slate-900">{badge}</span>
      ) : null}
    </Link>
  )
}

function SidebarContent({ collapsed = false, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const { user, logout } = useAuth()
  const isAdmin = user?.role === 'admin'
  const { data } = useQuery({ ...invitesQuery, enabled: isAdmin })
  const pending = data?.invites.filter((i) => i.status === 'pending').length ?? 0
  const sections = useSections(isAdmin)

  return (
    <div className="flex h-full flex-col">
      <div className={cn('flex h-14 shrink-0 items-center px-4', collapsed && 'justify-center px-2')}>
        <Link to="/dashboard" onClick={onNavigate} aria-label="TracItAI dashboard" className={cn('rounded', focus)}>
          <Logo>{collapsed ? 'T' : 'TracItAI'}</Logo>
        </Link>
      </div>
      <nav aria-label="Main" className="flex-1 space-y-4 overflow-y-auto px-2 py-2">
        {sections.map((s) => (
          <div key={s.title}>
            {!collapsed && (
              <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wide text-brand-slate-500">{s.title}</p>
            )}
            <div className="space-y-0.5">
              {s.items.map((item) => (
                <SidebarLink
                  key={item.to}
                  item={item}
                  collapsed={collapsed}
                  onNavigate={onNavigate}
                  badge={item.to === '/admin/invites' ? pending : undefined}
                />
              ))}
            </div>
          </div>
        ))}
      </nav>
      {user && (
        <div className="shrink-0 space-y-1 border-t border-brand-slate-100 p-2 dark:border-brand-slate-700">
          <div className={cn('flex items-center gap-3 px-2 py-2', collapsed && 'justify-center')}>
            <span
              aria-hidden
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-green-500 text-sm font-semibold text-white"
            >
              {initials(user.name)}
            </span>
            {!collapsed && (
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{user.name}</p>
                <p className="truncate text-xs text-brand-slate-500">{user.email}</p>
              </div>
            )}
          </div>
          <SidebarLink
            item={{ to: '/settings', label: 'Settings', icon: Settings }}
            collapsed={collapsed}
            onNavigate={onNavigate}
          />
          <button
            type="button"
            onClick={() => void logout()}
            title={collapsed ? 'Log out' : undefined}
            className={cn(
              'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-brand-slate-700 hover:bg-brand-slate-100 dark:text-brand-slate-100 dark:hover:bg-brand-slate-700',
              focus,
              collapsed && 'justify-center px-2',
            )}
          >
            <LogOut className="h-5 w-5 shrink-0" aria-hidden />
            {collapsed ? <span className="sr-only">Log out</span> : 'Log out'}
          </button>
        </div>
      )}
    </div>
  )
}

function MobileTabBar() {
  const { pathname } = useLocation()
  const [moreOpen, setMoreOpen] = useState(false)
  useEffect(() => setMoreOpen(false), [pathname])
  useEffect(() => {
    if (!moreOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMoreOpen(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [moreOpen])
  const moreActive = !MOBILE_TABS.some((t) => isActive(t, pathname))

  return (
    <>
      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-brand-slate-100 bg-white pb-[env(safe-area-inset-bottom)] md:hidden dark:border-brand-slate-700 dark:bg-brand-slate-900"
      >
        {MOBILE_TABS.map((t) => {
          const active = isActive(t, pathname)
          return (
            <NavLink
              key={t.to}
              to={t.to}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-medium',
                focus,
                active ? 'text-brand-green-600 dark:text-brand-green-500' : 'text-brand-slate-500',
              )}
            >
              <t.icon className="h-5 w-5" aria-hidden />
              {t.label.replace('My ', '').replace(' Clips', '')}
            </NavLink>
          )
        })}
        <button
          type="button"
          aria-expanded={moreOpen}
          onClick={() => setMoreOpen((o) => !o)}
          className={cn(
            'flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-medium',
            focus,
            moreActive ? 'text-brand-green-600 dark:text-brand-green-500' : 'text-brand-slate-500',
          )}
        >
          <Ellipsis className="h-5 w-5" aria-hidden />
          More
        </button>
      </nav>
      {moreOpen && (
        <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true" aria-label="More navigation">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMoreOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[80vh] overflow-y-auto rounded-t-2xl bg-white pb-[env(safe-area-inset-bottom)] dark:bg-brand-slate-900">
            <div className="flex justify-end p-2">
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setMoreOpen(false)}
                className={cn('rounded p-2', focus)}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <SidebarContent onNavigate={() => setMoreOpen(false)} />
          </div>
        </div>
      )}
    </>
  )
}

export default function AppShell() {
  const { pathname } = useLocation()
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === '1')
  const [drawerOpen, setDrawerOpen] = useState(false)

  useEffect(() => setDrawerOpen(false), [pathname])
  useEffect(() => {
    if (!drawerOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setDrawerOpen(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [drawerOpen])

  function toggleCollapsed() {
    setCollapsed((c) => {
      localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1')
      return !c
    })
  }

  return (
    <div className="min-h-screen">
      {/* Desktop: persistent sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-30 hidden border-r border-brand-slate-100 bg-white lg:block dark:border-brand-slate-700 dark:bg-brand-slate-900',
          collapsed ? 'w-16' : 'w-60',
        )}
      >
        <SidebarContent collapsed={collapsed} />
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className={cn(
            'absolute -right-3 top-4 rounded-full border border-brand-slate-100 bg-white p-1 text-brand-slate-500 shadow-sm dark:border-brand-slate-700 dark:bg-brand-slate-900',
            focus,
          )}
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
      </aside>

      {/* Tablet: drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 hidden md:block lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="absolute inset-0 bg-black/50" onClick={() => setDrawerOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-60 bg-white dark:bg-brand-slate-900">
            <SidebarContent onNavigate={() => setDrawerOpen(false)} />
          </aside>
        </div>
      )}

      <div className={cn(collapsed ? 'lg:pl-16' : 'lg:pl-60')}>
        <header className="flex h-14 items-center gap-3 border-b border-brand-slate-100 px-4 lg:hidden dark:border-brand-slate-700">
          <button
            type="button"
            aria-label="Open menu"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen(true)}
            className={cn('hidden rounded p-2 hover:bg-brand-slate-100 md:block dark:hover:bg-brand-slate-700', focus)}
          >
            <Menu className="h-5 w-5" />
          </button>
          <Link to="/dashboard" aria-label="TracItAI dashboard" className={cn('rounded', focus)}>
            <Logo />
          </Link>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6 pb-24 md:pb-6">
          <Outlet />
        </main>
      </div>
      <MobileTabBar />
    </div>
  )
}
