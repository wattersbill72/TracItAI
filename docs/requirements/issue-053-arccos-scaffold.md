# Requirements — Issue 053: Arccos Scaffold

**Depends on:** Issue 018

## Scope (scaffold only; no Arccos call is made)
- `ARCCOS_ENABLED` in `env.ts`: `'true'` or `'false'`, default false, parsed to a boolean. In `.env.example`.
- `src/server/services/arccosService.ts`: `getRounds`, `getRoundShots`, `syncRoundToSession`, each throwing `NotImplementedError`; `ArccosRound` and `ArccosShot` types.
- `POST /api/arccos/sync`: behind `withAuth`; returns 503 `ARCCOS_NOT_ENABLED` while the flag is off; when on, checks session ownership and returns 501 until the service is implemented.
- `GET /api/admin/arccos` (`withAdmin`): status "Pending API Access". Shown as a card on the admin telemetry page, which is the console home.
- Settings: Arccos row now reads "Coming soon: API access pending" with a plain explanation.
- `// ARCCOS_INTEGRATION:` comments at the schema columns (`arccos_round_id`, `arccos_shot_id`), the `sg_source` enum, the manual SG override route, and the SG column writer. Schema hooks already existed; no migration.

## Notes
- v1 dropped Arccos, so the manual SG entry (#034) writes `arccos_override`; the sync will write the same value from the API.
- The landing page still mentions Arccos in its copy (#012); that is marketing text, not changed here.
