# Requirements — Issue 042: Trends API

**Depends on:** Issue 036

## Scope
`GET /api/trends/summary`, `/attribute`, `/correlations`, `/by-club`, `/sg-trend` (all `withAuth`; every query starts from the caller's own rounds or shots). `range` is 7, 30, 90 or `season` (calendar year to date; invalid values fall back to the endpoint default). Logic: `trendsService.ts` (queries; one fetch per entity, folded in code, no per-row queries; capped at 20,000 shots) and `trendsMath.ts` (pure, tested).

## Definitions
- **avgScore / avgPutts:** averaged over rounds with at least nine holes entered. FIR and GIR are over holes where the value was recorded. SG figures are the per-round average of the round's summed shot SG, over rounds that have SG.
- **attribute rate:** share of a round's shots carrying the tag; tags the user rejected are excluded, unreviewed auto tags are included.
- **correlations:** phi coefficient between each *cause* tag (swing feel, situation, setup, mechanics) and each *effect* tag (ball flight, quality) over shots with at least one **confirmed** tag (user-added or accepted). Needs 20 such shots overall and 3 co-occurrences per pair; pairs at or above 0.40 are returned, strongest first. It uses all history, not the range, because the sample is the constraint.
- **by-club:** pull rate is the share of shots tagged `pull`; mishit rate is thin, fat, toe, heel, topped or mishit.

## Notes
- Empty histories return zeros, nulls or empty arrays, never errors.
- Request guards and the math are tested; the SQL has not run against a database.
