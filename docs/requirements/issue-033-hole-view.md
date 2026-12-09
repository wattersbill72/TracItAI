# Requirements — Issue 033: Hole View

**Depends on:** Issues 026, 032

## Scope
`/rounds/:id/holes/:n` (`HolePage`) plus `GET /api/sessions/[id]/holes/[n]`: hole header (par, yards, score, FIR, GIR, putts), hole SG with the category split, previous/next hole (buttons and left/right arrow keys, ignored while typing), shot list with club, distance, result, per-shot SG bar, a video icon when a clip is matched, untagged shots highlighted, "To review" badge for unreviewed auto tags, link to `/shots/:id`, "Edit hole summary" and "Add missed shot" (both open the entry form on that hole), and the clips for the hole. The round page's hole rows now link here.

## Deviations
- **HCP** (handicap index) is not shown in the header; it is stored but the API returns only par and yards.
- **Shot thumbnails** are not generated (no frame extraction exists); the list shows a video icon instead.
- **Clip status per clip** (e.g. "CV complete") is on the shot page, not in this list. Drafts from voice are excluded until confirmed.
