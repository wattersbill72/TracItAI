# Requirements — Issue 037: Clarification Queue UI

**Depends on:** Issues 031, 036

## Scope
The queue UI was built with #032 (Needs review tab). This issue adds: entry points from the round page ("Review N clips", opens the tab) and a dashboard notice with the count of unresolved clips; skipped cards move to the bottom instead of disappearing; desktop keyboard control on the first card (left/right arrows choose DTL or Face-on, digits choose the hole, Enter confirms); empty state. Dashboard API gained `pendingClipReviews`.

## Deviations
- **No clip thumbnail or capture time on the card:** there is no frame extraction, and the capture time is not returned by the status endpoint. The card shows the filename, confidence and the reason for each signal.
- "Skip" order is per page visit; it resets on reload.
