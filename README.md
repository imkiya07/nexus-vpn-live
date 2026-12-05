# NEXUS VPN — Phase 1

A complete VPN business system built to the owner's Figma design (`DESIGN_SPEC.md`):
marketing website + customer portal + admin console, with real accounts, plans,
coupons, Stripe subscriptions, and a VPN Gate-powered server network.

> **Status: built and tested locally. NOT deployed.** The existing SwiftBird
> app/backend are untouched and still live; this is a separate codebase.

## Architecture

```
nexus-vpn/
├── apps/
│   ├── web/    Next.js 15 (App Router) + Tailwind v4 — marketing site,
│   │           customer portal (/portal), admin console (/admin)
│   └── api/    NestJS + Prisma + PostgreSQL — REST API under /api,
│               Stripe webhooks, VPN Gate feed, Mailgun mailer
├── scripts/dev-db.sh   local PostgreSQL for dev/test (see below)
├── API_CONTRACT.md     the fixed API contract both apps are built against
├── DESIGN_SPEC.md      full extraction of the Figma design
└── design-seed.json    machine-readable design copy (plans, coupons, marketing)
```

- **Money** is integer cents everywhere. **All pricing is computed server-side**
  by one `PricingService` used by both coupon validation and checkout.
- **Coupons**: percent or fixed-amount, expiry, max redemptions, per-plan
  eligibility. Percent discount rounds to the nearest cent
  (`Math.round(list × pct/100)`); totals never go below 0. A redemption is
  recorded `pending` when a checkout session is created and only counts
  against the usage limit once the payment webhook confirms it.
- **Stripe**: Checkout Sessions (ad-hoc price from the server-computed total),
  idempotent webhook processing (`WebhookEvent` table — a duplicate event is
  acknowledged without re-processing), subscription states
  active / past_due / canceled synced from Stripe events, and **insert-only
  invoice records** (nothing in the codebase updates or deletes an invoice).
- **Payments-not-configured state**: with no `STRIPE_SECRET_KEY` set, the whole
  system runs normally; checkout returns `503 PAYMENTS_NOT_CONFIGURED` and the
  portal/admin show a clear "not configured" state. No fake success anywhere.
- **VPN data plane (MVP)**: free VPN Gate servers
  (`vpngate.net/api/iphone/` CSV, 30-min cache, last-good fallback), sorted by
  speed — first 15 are Free tier, the rest Premium. Premium `.ovpn` configs are
  gated to active subscribers; admins can also add manual servers (with their
  own config) from the console. Per-user **device keys** are generated,
  listed, revocable and rotatable in the portal; only a hash + fingerprint is
  stored, the secret is shown once at creation.
- **Admin**: separate admin accounts with roles — `admin` (full) and
  `support` (read-only; write endpoints return 403). Every admin mutation
  writes an audit-log row. First admin is created via the setup screen.
- **Mailer**: password-reset email sends via Mailgun when configured;
  otherwise it is an honest no-op (token stored, send logged as not
  configured).

### A note on the design's numbers
The Figma design contains sample marketing figures ("Trusted by 2.4M+…",
"6,200+ servers", "$284,920 MRR", portal bandwidth stats). Per the owner's
no-demo-data rule: marketing copy lives in editable **site settings** seeded
with the design's wording, while every operational number in the portal and
admin (users, revenue, subscriptions, server counts) is a **real database
value**. Portal bandwidth/telemetry panels from the design were omitted
rather than fabricated — there is no data source for them yet.

## Run it locally

```bash
# 1. Local PostgreSQL (embedded binaries, no system install needed)
bash scripts/dev-db.sh            # PostgreSQL on 127.0.0.1:5544

# 2. Install + set up the API
npm install                       # from repo root (workspaces)
cp .env.example apps/api/.env     # then edit secrets if desired
cd apps/api
npx prisma migrate dev            # creates nexus_dev + schema
npx prisma db seed                # plans, coupons, site settings from the design
npm run start:dev                 # API on http://localhost:4000

# 3. Web (separate terminal)
cd apps/web                       # NEXT_PUBLIC_API_URL defaults to localhost:4000/api
npm run dev                       # http://localhost:3000
```

Local dev admin (created during development smoke tests, **dev database
only**): `admin@nexus.local / adminpass123` — or wipe and use the first-run
setup screen at `/admin/setup`.

## Tests

```bash
cd apps/api && npm test           # 16 tests, 2 suites — all passing
```
Covered: auth (signup/login/wrong-password), coupon math (percent, fixed,
floor-at-0, expired, exhausted, plan-ineligible), checkout pricing via a
stubbed Stripe service (no live Stripe calls in tests), webhook idempotency,
RBAC denials (support role, cross-kind tokens), premium config gating.
Tests run against the real `nexus_test` database (see `TEST_DATABASE_URL`).
Known cosmetic note: Jest prints an "open handles" warning on exit (a cache
timer); all tests pass.

## Environment variables

See `.env.example`. Required: `DATABASE_URL`, `JWT_SECRET`,
`ADMIN_JWT_SECRET`. Optional (feature switches): `STRIPE_SECRET_KEY` +
`STRIPE_WEBHOOK_SECRET` (+ `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` on the web),
`MAILGUN_API_KEY` + `MAILGUN_DOMAIN`.

## Deploy plan (when the owner says go)

- **API**: a Render web service (always-on instance recommended — the VPN
  Gate cache and webhook endpoint should not cold-start), `DATABASE_URL`
  pointing at a hosted Postgres (e.g. Neon), env vars above, build
  `npm run build -w @nexus/api`, start `node apps/api/dist/main.js`, then
  `prisma migrate deploy` + seed once.
- **Web**: Render or Vercel, `NEXT_PUBLIC_API_URL` set to the API's public
  `/api` URL.
- **Stripe**: create the webhook endpoint `https://<api-host>/api/webhooks/stripe`
  for `checkout.session.completed`, `invoice.paid`, `invoice.payment_failed`,
  `customer.subscription.updated`, `customer.subscription.deleted`; put its
  signing secret in `STRIPE_WEBHOOK_SECRET`.
- Full step-by-step: `SETUP_GUIDE.md`.
