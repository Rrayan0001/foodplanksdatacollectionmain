# Food Planks — Customer Visit & Retention Portal

Next.js 15 (App Router) + TypeScript + Tailwind + shadcn-style UI + Drizzle ORM on Neon Postgres.
Subdomain: `data.foodplanks.in`. Built from `foodplanks-data-portal-spec.md`.

## What's built

- **Staff (`/entry`)** — mobile-first capture with auto-format, consent notice, big Save button,
  identical `Saved ✓` for new / repeat / ignored entries, offline queue with retry, PWA installable.
- **Admin (`/dashboard` etc.)** — KPIs, 7 charts, retention cohorts, per-staff anomaly flags,
  masked customer list with search/filters, reveal (audited), opt-out / anonymise, one-time legacy
  CSV import, reports + audited CSV export (full numbers only after password re-entry), staff
  management, settings, audit log.
- **Public** — `/privacy` notice and optional QR self-entry at `/q/<token>`.
- **Core logic** — E.164 normalisation + junk rejection, HMAC lookup + AES-256-GCM encryption,
  configurable visit window (default 6h), advisory lock against double-tap, argon2id passwords,
  iron-session cookies (HTTP-only/Secure/SameSite=Lax), role checks on the server, rate limits,
  login lockout, security headers, noindex, monthly retention job.

## Quick start

1. `cp .env.example .env.local` and fill in `DATABASE_URL`, `AUTH_SECRET`, `PHONE_HASH_PEPPER`, `PHONE_ENC_KEY`.
   Generate secrets: `openssl rand -base64 48` for AUTH_SECRET / pepper, `openssl rand -base64 32` for the enc key.
   **Back up the pepper and enc key** — losing the pepper makes every existing number unmatchable.
2. `npm install`
3. Create the Neon database, then `npm run db:migrate` (or `psql "$DATABASE_URL" -f sql/schema.sql`).
4. Set admin passwords in `.env.local`, then `npm run seed` (creates 2 admin accounts, the QR system
   user and default settings including a QR token).
5. `npm run dev` → http://localhost:3000

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` / `npm start` | Production build / serve |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest unit tests (phone, crypto, counting, CSV) |
| `TEST_DATABASE_URL=... npx vitest run tests/integration.test.ts` | Optional DB integration tests (double-tap, windows, opt-out) against a migrated test DB |
| `npm run db:generate` | New Drizzle migration after schema edits |
| `npm run db:migrate` | Apply migrations to Neon |
| `npm run seed` | Seed admins + QR user + settings |
| `npm run import:legacy` | CLI legacy import: `npm run import:legacy -- ./customers.csv` |
| `npm run retention:cleanup` | Anonymise stale customers (also via monthly cron) |

## Deployment (Vercel)

1. Push the repo, import in Vercel, add all env vars from `.env.example`.
   Vercel Production deploys from `main`; adding env vars does not trigger a build — push a new
   commit or use **Deployments → Redeploy** after setting them. Check the build log in the
   Deployments tab if no production deployment appears.
2. DNS for `foodplanks.in`: `CNAME data → cname.vercel-dns.com`; add `data.foodplanks.in` in
   Project → Domains. HTTPS is automatic.
3. `vercel.json` schedules `/api/cron/retention` monthly. `CRON_SECRET` (16+ chars) is **required** —
   the job fails closed with 503 if it is unset. Vercel sends `Authorization: Bearer $CRON_SECRET`.
4. Run `npm run db:migrate` and `npm run seed` against the production Neon branch once.
5. **Do not link** this subdomain from the public site. `robots.txt`, `noindex` metadata and
   `X-Robots-Tag` are already configured.

## Importing the 20,000 legacy numbers

Admin UI: `/import` (locked after success; re-enable in `/settings`). CSV needs a `phone` column;
optional `name` and `last_visit_date`. Invalid rows are dropped, in-file duplicates removed, inserts
batched 1,000 at a time with `ON CONFLICT DO NOTHING`. Imported rows are `legacy_import`,
`baseline_visits=1`, `consent_status=legacy_unverified` — shown as **1**; first portal visit → **2**.

**Compliance:** the spec §0 warns that reusing numbers collected for another purpose (bookings,
delivery, Zomato/Swiggy) may need fresh consent. Do **not** market to `legacy_unverified` numbers
until re-consented. Get a lawyer to review §0 and §10 before launch.

## QR self-entry

Settings generates a token; print a QR pointing to `data.foodplanks.in/q/<token>` on the table/bill
folder. Guests enter their own number with consent. The printable SVG QR is served from `/api/qr`
(admin only) and regenerated in Settings. Staff-entry and QR run in parallel; QR uses a system user
and `channel='qr'`. OTP is optional in the spec and not enabled in v1 (no SMS provider configured;
DLT registration required in India if added).

## Verifying the spec's testing checklist

- Unit tests cover format normalisation, junk rejection, masking, hash/encryption, the counting
  decision table, CSV parsing and escaping (`npm test`).
- Double-tap protection uses `pg_advisory_xact_lock(hashtext(phone_hash))` inside one transaction.
- Staff responses are identical across all outcomes; admin routes re-check `requireAdmin()` in
  server layouts, actions and route handlers.
- `robots.txt` disallows `/`, every response sets `X-Robots-Tag: noindex, nofollow`.
- Neon dev/prod branches + daily backups recommended (configure in Neon console).

## Notes / caveats

- Analytics use `Asia/Kolkata` for day bucketing (Yelahanka, Bengaluru).
- `phone_last4` is an additive column: the spec's `phone_masked` masks the last 2 digits, but §8.4
  requires last-4 search, so last-4 is stored separately (admin-only).
- GDPR/DPDP-style deletion anonymises the number and name but keeps the HMAC hash with `opted_out`
  so a guest cannot be silently re-added.
- Database-driven rate limiting is used (spec §5 permits "or DB table"); Upstash env vars are
  reserved for a future swap.
- Restaurant address/hours in `lib/constants.ts` come from third-party listings in the spec —
  verify against the live site and replace before launch.
