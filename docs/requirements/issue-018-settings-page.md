# Requirements — Issue 018: User Settings Page (Full Implementation)

**Depends on:** Issues 011, 017

## Scope
Extend `/settings` (built in #011): email explanation, password strength indicator, connected-services card, danger zone with deletion request; `POST /api/users/me/deletion-request`.

## Decisions
- Strength per spec: weak < 8 chars; fair = 8+ with a number or mixed case; strong = 10+ with upper, lower, number and symbol. Anything 8+ that is neither fair nor strong (e.g. all lowercase letters) rates weak. The indicator is advisory; the enforced rule stays 8+, 1 uppercase, 1 number.
- Deletion request: emails every active admin user (user name and email HTML-escaped) and records an `account.deletion_requested` telemetry event. No data is deleted. Limited to 3 requests per user per hour (in-memory). The bootstrap admin address (admin@tracitai.com) may not have a mailbox; real admins receive it once promoted (#013).
- Connected services is static display: Golf Intelligence "Active", Arccos "Coming soon".
