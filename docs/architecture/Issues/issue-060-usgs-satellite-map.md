# Issue 060 — Satellite Map (USGS Imagery + MapLibre)

**Phase:** 4 — Course Library
**Labels:** `ui-ux`, `feature`
**Depends on:** Issue 058
**Branch:** `feature/issue-060-usgs-satellite-map`

---

## Objective

Show a satellite map of the course with tee and green marks drawn on it, and let the user adjust a mark by dragging it. Replaces the Apple Maps plan: no account, no keys, no per-tile cost.

## Decisions

- Imagery: USGS National Map `USGSImageryOnly` cached tiles (public domain; US coverage only). Attribution shown on the map: "USDA, USGS The National Map: Orthoimagery".
- Renderer: MapLibre GL JS (BSD). Owner approved adding this dependency. Loaded lazily on map screens only; not in the initial bundle.
- Non-US courses: no imagery; marking still works from GPS. Revisit Amazon Location Service if non-US users appear.
- Alaska imagery has licence limits; show no imagery claim for it.

## Acceptance Criteria

- [ ] `MapLibre` dynamically imported; bundle check shows no growth in the entry chunk
- [ ] Course detail shows the map centred on marked holes (or the user's current location when none)
- [ ] Marks render as tee and green pins labelled by hole; dragging a pin saves an adjusted mark (accuracy recorded as manual)
- [ ] Attribution visible; tile errors fall back to a plain background with a notice
- [ ] Works offline-tolerant: marking by GPS does not depend on the map loading
- [ ] No API keys, no new env vars
