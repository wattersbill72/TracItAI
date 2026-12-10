# Issue 060 — Apple Maps (MapKit JS) Map and Course Lookup

**Phase:** 4 — Course Library
**Labels:** `ui-ux`, `feature`
**Depends on:** Issue 058
**Branch:** `feature/issue-060-apple-maps`

---

## Objective

Show a satellite map of the course, place tee and green marks on it, and use Apple Maps search to find a course's location when creating one.

## Blocked on owner

- Apple Developer Program membership; a Maps ID, Team ID, Key ID and the private key (`.p8`).
- Confirmation to add MapKit JS (external script from Apple) and four env vars: `APPLE_MAPS_TEAM_ID`, `APPLE_MAPS_KEY_ID`, `APPLE_MAPS_PRIVATE_KEY`, `APPLE_MAPS_ID`.

## Acceptance Criteria

- [ ] `GET /api/maps/token` (withAuth) signs a short-lived MapKit JS JWT server-side; the private key never reaches the client.
- [ ] Map loads lazily on course detail and marking screens only; not in the initial bundle.
- [ ] Marks render as pins; tapping the map can place or adjust a mark.
- [ ] Course search can geocode a course name via MapKit search.
- [ ] Works when the map fails to load: marking still works from GPS alone.
