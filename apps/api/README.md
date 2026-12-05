# @nexus/api — NEXUS VPN backend (NestJS + Prisma + PostgreSQL)

Implements `../../API_CONTRACT.md` exactly. Base URL dev: `http://localhost:4000/api`.

## Run
```bash
bash ../../scripts/dev-db.sh          # local Postgres on 127.0.0.1:5544
cp ../../.env.example .env            # then set JWT secrets (dev .env already created)
npx prisma migrate dev                # creates nexus_dev + runs seed
npm run build && npm start            # or: npm run dev (ts-node)
npm test                              # Jest integration tests against nexus_test
```

## Key decisions (documented per contract)
- **Pricing**: `PricingService` is the only place totals are computed; coupon
  validate and checkout both call it. Rounding: percent discount =
  `Math.round(list * value / 100)` (nearest cent). Premium yearly 4188 with
  NEXUS60 → discount 2513, total **1675**. Fixed discounts are capped at the
  list price; totals never go below 0.
- **Coupon redemptions**: a `CouponRedemption(status=pending)` is recorded at
  checkout-session creation and confirmed by the Stripe webhook on
  `checkout.session.completed`. Only **confirmed** redemptions count against
  `maxRedemptions`.
- **Invoices are insert-only** — no update/delete code paths exist.
- **Stripe**: only constructed when `STRIPE_SECRET_KEY` is set; otherwise
  billing/webhook endpoints return `503 {code:"PAYMENTS_NOT_CONFIGURED"}` and
  `GET /api/public/site` reports `paymentsConfigured:false`. Checkout uses
  ad-hoc `price_data` with the server-computed amount, `mode=subscription`,
  recurring mapping monthly→month/1, yearly→year/1, two_year→year/2, metadata
  `userId/planId/period/couponCode`.
- **Mailer**: Mailgun REST via fetch when `MAILGUN_API_KEY`+`MAILGUN_DOMAIN`
  are set; otherwise a no-op that logs "mail not configured" (no fake sends).
- **VPN Gate feed**: `GET https://www.vpngate.net/api/iphone/` CSV, 30-min
  in-memory cache, last-good fallback; on failure (e.g. unreachable from this
  VM) it serves manual DB servers only and never crashes. Tier split:
  sort by Speed desc, first 15 = free, rest = premium. Feed entries can be
  overridden by creating a manual server with the same host/name (Phase 1
  simplification per contract).
- **Device keys**: only the sha256 hash + 8-char fingerprint of the secret are
  stored; the secret (`nxk_…`) is returned once at creation/rotation.
- **Auth**: bcryptjs hashing; customer/admin JWTs use different secrets and a
  `kind` claim, each side rejects the other's tokens. Support role is
  read-only (all non-GET admin routes 403). Every admin mutation writes an
  `AuditLog` row.

## Environment note (this VM)
Prisma engine binaries could not be downloaded by Prisma's own downloader
(connection resets through the egress proxy), so they were fetched with curl
from `binaries.prisma.sh` (commit `c2990dca…`, `debian-openssl-3.0.x`) into
`node_modules/@prisma/engines/`. On a normal network, `npm install` +
`prisma generate` works unaided.
