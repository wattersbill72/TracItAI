# Issue 059 — Automatic Shot Distance From GoPro GPS

**Phase:** 7 — Shot Review
**Labels:** `golf`, `cv`, `enhancement`
**Depends on:** Issues 028, 058
**Branch:** `feature/issue-059-gps-auto-distance`

---

## Objective

Use the GPS point from each clip (`gpmf.ts`) and the green mark to fill start distance to pin for shots over 30 yards, feeding strokes gained. Short game and putts keep entered distances.

## Acceptance Criteria

- [ ] Distance computed only when clip GPS accuracy is acceptable and the hole's green is marked.
- [ ] Computed values are labelled as such and never overwrite a value the user entered.
- [ ] Shot list and shot page show "(GPS)"; editing the distance replaces it with the entered value.
