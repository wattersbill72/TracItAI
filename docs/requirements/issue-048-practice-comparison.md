# Requirements — Issue 048: Range vs Course Comparison

**Depends on:** Issues 044, 046

## Scope
- `GET /api/trends/compare` lists clubs with shots in both settings; `?club=` returns one comparison. Scoped to the caller's non-deleted range and round sessions.
- `/compare` page: club selector, side-by-side pull rate, early-release rate, average distance, top tag; "Large gap" flag and a pressure/routine message.
- Linked from the trends page and the range session view.
- Gap rule: course rate more than 15 percentage points worse than the range rate (pull or early release). Exactly 15 is not a gap; a better course rate never is.
- Minimum 5 shots in each setting; below that the page says how many it has.
- A gap writes a "Pressure or routine gap" alert card through the pattern engine (`practice_gap`, one per club, max two).

## Decisions
- "Gap over 15%" is read as percentage points.
- The practice-gap card uses the 5-shot floor from this issue, not the 15-shot floor of #044's other types.
- Range shots now accept an optional distance so average distance can be compared; without it the range column shows a dash.
- Recent window for the card is 180 days; the comparison page is all-time.

## Acceptance
- [x] All items above.
