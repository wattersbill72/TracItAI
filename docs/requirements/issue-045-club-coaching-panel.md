# Requirements — Issue 045: Club Breakdown, Coaching Patterns, Filter Pills

**Depends on:** Issues 043, 044

## Scope
- Club table: pull-rate bar per club (red 40%+, amber 25%+, green below), shots, top co-tag.
- Pattern cards from `GET /api/trends/patterns`: left border red / green / blue for alert / insight / info, title, description, metric badge, "Dismiss for 30 days".
- `DELETE /api/trends/patterns/[id]` returns `{ success: true }`; scoped to the caller; the card stays hidden 30 days.
- Filter pills: clicking a tag in the club table or correlation table filters every trend query to shots with that tag; active club and tag filters show as removable pills, plus "Clear all".

## Decisions
- The page calls `generate-insights` when no cards exist or the last run is over 24 hours old, once per visit.
- The club-breakdown "co-tag" is the club's most common live tag, as built in #042.
- The spec's third example card ("most consistent club") is not a pattern type in #044 and is not generated.

## Acceptance
- [x] All items above.
