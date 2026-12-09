# Requirements — Issue 035: Auto-Detected Tag Panel

**Depends on:** Issue 034

## Scope
`AutoTagPanel` on the shot page: tags from video and voice grouped as Ball flight, Setup, Mechanics, Voice and other; each row has name, measured value, source badge, confidence bar (green 75% and up, amber 50-74%, red below), accept and reject. Accepted rows get a green tint, rejected rows dim with a dashed border. "Accept all" and a pending count. `PUT /api/shot-tags/[id]` and `POST /api/shot-tags/bulk-confirm` (ownership enforced through the tag's shot; foreign ids are ignored). Events `tag.confirmed` and `tag.rejected` fire from the client and are recorded server-side.

## Decisions
- Source badges: DTL, Face-on, Ball flight and Voice. The tag row has no camera field, so DTL versus Face-on is derived from the tag key (mirrors which measurements `swing_math.py` produces per view).
- Voice tags are created when a voice draft is confirmed: spoken conditions become `auto_nova` tags marked accepted (the user just reviewed the shot), swing thoughts become the shot note if it has none.
- A `rejected` tag stays stored (`user_confirmed = false`) and is excluded from trends.
