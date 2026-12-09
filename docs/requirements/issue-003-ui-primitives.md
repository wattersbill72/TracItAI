# Requirements — Issue 003: UI Component Primitives & Design System

**Depends on:** Issue 001

## Scope
1. Brand palette + fonts as Tailwind v4 `@theme` tokens in `src/index.css` (v4 has no `tailwind.config.ts`).
2. Components in `src/components/ui/`: Button, Input, Card, Badge, Modal, Spinner, Table, Tabs, ProgressBar, ConfidenceBar, EmptyState, Alert. Barrel export in `index.ts`.
3. Layouts in `src/components/layout/`: AppShell, AdminShell, PublicShell (Outlet-based).
4. `/dev/components` route showing every component.

## Decisions
- Dark mode: Tailwind v4 default `dark:` variant (system preference). No toggle.
- No auth state exists yet (#010). AppShell takes optional `user` / `onLogout` props; wiring happens in #010/#016. Nav links are placeholders for routes built later.
- Layouts are route elements using `<Outlet />`; App.tsx routes updated accordingly. Existing page stubs unchanged.
- No new dependencies (clsx, tailwind-merge, lucide-react already installed).
- Modal: portal, ESC, outside click, focus trap, restores focus on close.
