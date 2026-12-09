# Requirements — Issue 004: Admin Seed Script & Environment Validation

**Depends on:** Issue 002

## Scope
1. `scripts/seed-admin.ts` — replace stub: idempotent, bcrypt cost 12, `is_system_account = true`, `role = admin`, never prints password or hash.
2. `scripts/seed-sg-baseline.ts` — new; Broadie lookup embedded as a constant, upserted on `(lie, distance_yards)`.
3. `package.json` — add `db:seed:sg-baseline`; seed scripts load `.env.local` if present.
4. `.env.example` — add `ADMIN_SEED_PASSWORD`.
5. `src/lib/env.ts` — add `validateEnv()` with a readable list of missing/invalid vars; `env` is built from it at import, so any handler importing `env` fails fast.

## Decisions
- Seed scripts check `DATABASE_URL` (and `ADMIN_SEED_PASSWORD`) first with a clear message. `src/server/db` imports `env`, which validates every variable, so the scripts import it dynamically after those checks. A full seed run therefore needs the complete env set (e.g. from `vercel env pull .env.local`).
- `--env-file-if-exists=.env.local` is passed to tsx for the seed scripts only. Password is still passed via the shell, not the file.
- Baseline values are embedded exactly as given in the issue spec; they are not independently verified against Broadie. Coverage gaps (fairway/rough stop at 250 yd, sand at 150, green at 60 yd) are in the spec and left for the SG engine (#023) to handle by interpolation/clamping.
- `validateEnv()` is not wired into `vite.config.ts`: the client bundle has no `VITE_*` variables yet.
- `tsx` is already a dev dependency; no new dependencies.
