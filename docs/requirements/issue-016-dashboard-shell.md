# Requirements — Issue 016: Dashboard Shell + Protected Layout + Routing

**Depends on:** Issues 003, 010

## Scope
`src/router.tsx` with all routes from the architecture doc, `?redirect=` login round-trip, per-route page titles, 404 page, `ComingSoon` placeholders, dashboard page, `GET /api/dashboard`.

## Decisions
- Routes live in `src/router.tsx` (`AppRoutes`); `App.tsx` keeps `BrowserRouter` and the auth bootstrap. Guards were built in #010; this issue changes them to the `?redirect=` form (replacing the earlier location-state approach). The redirect target is accepted only if it starts with a single `/` (blocks open redirects).
- `/rounds` is added as a placeholder: the nav's "My Rounds" needs a target and the spec's route list omits it.
- Dashboard file stays `src/app/dashboard/DashboardPage.tsx` (existing name).
- `GET /api/dashboard` (`withAuth`, every query scoped to `req.user.id`) returns the last 5 sessions and stats. FIR% = fairway hits / holes with a recorded fairway result; GIR% likewise; avg score = mean of per-round totals for rounds that have scores; rounds this month by `session_date`. Stats are null when there is no data. Until rounds exist (#022+) the dashboard shows its empty state.
- Page titles: `TitleManager` maps the pathname to a title (`"<Page> · TracItAI"`); unmatched paths get the 404 title.
- Quick actions link to routes that are placeholders until their issues land.
