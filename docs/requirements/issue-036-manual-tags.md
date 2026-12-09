# Requirements — Issue 036: Manual Tags and Notes

**Depends on:** Issue 035

## Scope
`ManualTagPanel`: the four spec categories as toggle pills (optimistic, reverted on failure), recently used first (browser storage), custom tags, a live summary line, and a 280-character note that saves on blur. `POST /api/shots/[id]/tags` (idempotent), `DELETE /api/shot-tags/[id]` (user tags only; auto tags are rejected instead), `PUT /api/shots/[id]/notes`. Migration `0005` adds `shots.notes`.

## Notes
- **Learning loop:** confirmations and rejections are stored with their source and confidence, and feed the trends and correlations (#042). Nothing retrains a model; the spec's "improves auto-detection" is not implemented beyond keeping that record. Clip-angle learning (#031) is separate and does work.
- Custom tags are stored under category `custom`; they appear in trends by key but not in cause/effect correlations.
