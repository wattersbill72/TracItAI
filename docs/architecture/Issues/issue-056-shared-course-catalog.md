# Issue 056 — Course Setup Without Golf Intelligence: Shared Course Catalog

**Phase:** 4 — Course Library (rework)
**Labels:** `golf`, `enhancement`
**Depends on:** Issues 020, 021
**Branch:** `feature/issue-056-shared-course-catalog`

---

## Objective

Golf Intelligence is not used for now. Course search must work with no provider key: users find courses already entered by other TracItAI users, copy one into their own library, and fall back to manual entry (#020) or scorecard photo (#057). This is the crowd-sourced base layer; each course is entered once and reused.

---

## Acceptance Criteria

- [ ] `GOLF_INTELLIGENCE_API_KEY` is optional; the app boots and every course route works without it. A configured key still enables the old Golf Intelligence results.
- [ ] `GET /api/courses/search` returns `catalog` results (name, city, state, holes, tee count, how many users hold it, `inLibrary`) from the shared catalog, plus `courses` (Golf Intelligence) only when configured. A Golf Intelligence failure never fails the search; it returns `giUnavailable: true`.
- [ ] `POST /api/courses/catalog/copy` clones a catalog course (tees and holes) into the caller's library; duplicate check as #020; hole modifications are not carried over.
- [ ] `courses.shared_to_catalog` (default true); a user can turn it off per course; off means invisible to others' search and copy.
- [ ] Catalog reads expose only course, tee and hole fields; never user ids or names.
- [ ] Results de-duplicate by name + city + state; the representative is another user's most complete entry (most tees, then newest); most-held courses sort first.
- [ ] Course setup page lists catalog results with "Use this course"; "Not listed? Enter manually" remains.
- [ ] `trackEvent`: `course.catalog_copy`
- [ ] Unit test for catalog grouping and ranking.

---

## Notes

- Catalog reads are intentionally cross-user (public reference data, same class as `sg_baseline`); every write stays scoped by `userId`.
- Quality risk: bad entries propagate. Sorting by how many golfers hold the course is the v1 control; moderation is out of scope.
