# Issue 058 — Tee and Green Marking (Geolocation)

**Phase:** 4 — Course Library
**Labels:** `golf`, `db`, `ui-ux`, `feature`
**Depends on:** Issue 056
**Branch:** `feature/issue-058-hole-marking`

---

## Objective

Users mark tee boxes and greens with the phone's GPS while on the course. Marks are stored per course and hole, shared through the catalog when two or more users agree, and used for yardage and (#059) automatic shot distances.

## Acceptance Criteria

- [ ] `hole_marks` table: user, course, hole, kind (`tee`/`green`; pin position deferred), tee name, lat, lon, accuracy_m, marked_at.
- [ ] "Mark tee" / "Mark green" buttons on the round hole screen and course detail; one tap, shows accuracy, rejects fixes worse than 20 m and asks to retry.
- [ ] Consensus: shared position is the median of marks within 25 m of each other from at least two users; otherwise own marks only.
- [ ] `src/lib/geo.ts`: haversine in yards, median position; unit-tested.
- [ ] Shared marks are derived, not copied: any user holding the same course (name + city + state) sees positions two or more golfers agree on; their own mark always wins.
