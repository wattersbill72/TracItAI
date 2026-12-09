# Requirements — Issue 043: Trends Dashboard UI

**Depends on:** Issues 042, 044

## Scope
- `/trends` page (`src/app/trends/TrendsPage.tsx`), lazy-loaded; Recharts lives in `TrendsCharts.tsx` and loads as its own chunk.
- Range selector 7d / 30d / 90d / Season; club dropdown; four KPI cards (pull rate, FIR%, GIR%, average score) with an arrow against the previous equal-length window.
- Pull rate (solid red) and early release (dashed amber) dual-line chart; strokes-gained line chart per category with the total as the heavy line.
- Club breakdown, root-cause correlation table, coaching pattern cards.
- Under 3 rounds (all time): controls dimmed with a tooltip, charts replaced by an empty state.

## API changes
- `summary` now returns `pullRate`, `allTimeRounds` and `previous` (the prior window; null for Season or when it has no rounds).
- `summary`, `attribute`, `sg-trend` accept `club` and `tag` filters; `by-club` accepts `tag` only (the table lists every club).

## Decisions
- Under a filter, FIR/GIR cover only holes where a matching shot was hit, and average score is hidden (a round total means nothing for one club).
- Pull-rate KPI arrow: lower is better. Stable band is 2 points (1 stroke for score).
- "Season" has no previous window, so its arrows read "no prior period".
- Correlations are all-time and ignore the range, as in #042 (they need the sample).

## Acceptance
- [x] All items above; charts use `ResponsiveContainer`; page lazy-loaded, Recharts out of the initial bundle.
