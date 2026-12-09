# Requirements — Issue 017: AppShell Navigation + Mobile Responsiveness

**Depends on:** Issue 016

## Scope
Rewrite `AppShell`: persistent sidebar (>=1024px), drawer sidebar with hamburger (768–1023px), bottom tab bar with a "More" sheet (<768px); user menu; admin section for admins; logo links to `/dashboard`.

## Decisions
- The spec's single "collapsible sidebar" is implemented per breakpoint: on desktop the sidebar can collapse to an icon rail (state persisted in `localStorage` under `tracitai.sidebar.collapsed`); on tablet it is an overlay drawer opened by the hamburger (closes on route change, overlay click, ESC).
- The sidebar's ADMIN section replaces `AdminShell`'s inner sidebar (it duplicated the same links), so `AdminShell` is now a pass-through `Outlet`. The pending-invites badge moved to the sidebar's Invites link. The section lists Invites in addition to the spec's Console/Users/Waitlist/Telemetry because the route exists.
- Active state: pathname prefix match, with explicit exclusions so "My Rounds" does not light up on `/rounds/new` and "My Courses" not on `/courses/new`; Dashboard and Console are exact matches.
- Mobile primary tabs: Dashboard, Rounds, Import, Trends, More. The More sheet holds every other item, the admin links, Settings and Log out.
- Nav links to placeholder routes (see #016) until those pages exist.
- No new dependencies; icons from lucide-react.
