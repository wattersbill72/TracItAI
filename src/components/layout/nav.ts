import {
  BarChart3,
  CirclePlus,
  Flag,
  History,
  LayoutDashboard,
  List,
  Map,
  MapPin,
  Shield,
  Target,
  Upload,
  UserPlus,
  Users,
  Activity,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  /** Paths under `to` that belong to a different item. */
  exclude?: string[]
  exact?: boolean
}

export interface NavSection {
  title: string
  items: NavItem[]
  adminOnly?: boolean
}

export const NAV_SECTIONS: NavSection[] = [
  {
    title: 'Play',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, exact: true },
      { to: '/rounds/new', label: 'New Round', icon: CirclePlus, exact: true },
      { to: '/rounds', label: 'My Rounds', icon: List, exclude: ['/rounds/new'] },
      { to: '/sessions', label: 'All Sessions', icon: History, exact: true },
    ],
  },
  {
    title: 'Analyse',
    items: [
      { to: '/import', label: 'Import Clips', icon: Upload },
      { to: '/trends', label: 'Trends', icon: BarChart3 },
    ],
  },
  {
    title: 'Practice',
    items: [
      { to: '/range', label: 'Range Sessions', icon: Target },
      { to: '/short-game', label: 'Short Game', icon: Flag },
    ],
  },
  {
    title: 'Courses',
    items: [
      { to: '/courses', label: 'My Courses', icon: Map, exclude: ['/courses/new'] },
      { to: '/courses/new', label: 'Add Course', icon: MapPin, exact: true },
    ],
  },
  {
    title: 'Admin',
    adminOnly: true,
    items: [
      { to: '/admin', label: 'Console', icon: Shield, exact: true },
      { to: '/admin/users', label: 'Users', icon: Users },
      { to: '/admin/waitlist', label: 'Waitlist', icon: UserPlus },
      { to: '/admin/invites', label: 'Invites', icon: UserPlus },
      { to: '/admin/telemetry', label: 'Telemetry', icon: Activity },
    ],
  },
]

/** Bottom tab bar on phones; everything else lives in the More sheet. */
export const MOBILE_TABS: NavItem[] = [
  NAV_SECTIONS[0].items[0],
  NAV_SECTIONS[0].items[2],
  NAV_SECTIONS[1].items[0],
  NAV_SECTIONS[1].items[1],
]

export function isActive(item: NavItem, pathname: string): boolean {
  if (item.exact) return pathname === item.to
  if (item.exclude?.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return false
  return pathname === item.to || pathname.startsWith(`${item.to}/`)
}
