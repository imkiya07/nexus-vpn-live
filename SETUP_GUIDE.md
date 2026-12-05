# NEXUS VPN — Go-Live Setup Guide

Phase 1 is built and tested locally. Nothing is deployed yet. Going live
needs the items below — most are accounts/keys only the owner can create.

## What the owner must supply

| # | Item | Where it goes | Notes |
|---|------|---------------|-------|
| 1 | **Hosted PostgreSQL** (e.g. Neon free tier) connection string | API env `DATABASE_URL` | Create a project + database at neon.tech; copy the pooled connection string. |
| 2 | **Stripe secret key** (`sk_live_…`) | API env `STRIPE_SECRET_KEY` | Stripe Dashboard → Developers → API keys. Until this is set, the site runs in "payments not configured" mode. |
| 3 | **Stripe publishable key** (`pk_live_…`) | Web env `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Same Stripe page. |
| 4 | **Stripe webhook signing secret** (`whsec_…`) | API env `STRIPE_WEBHOOK_SECRET` | Created in step 4 below — needs the deployed API URL first. |
| 5 | **JWT secrets** (two long random strings) | API env `JWT_SECRET`, `ADMIN_JWT_SECRET` | Any password generator; 32+ characters each. Never reuse the dev values. |
| 6 | **Mailgun API key + domain** (optional) | API env `MAILGUN_API_KEY`, `MAILGUN_DOMAIN`, `MAILGUN_FROM` | Only needed for password-reset emails; without it resets still work via admin-assisted flow but no email is sent. The owner already has a Mailgun account (used by Merbolem). |
| 7 | **Hosting** | Render (API + web) or Vercel (web) | API should be an always-on instance (Render Starter) so webhooks and the server-feed cache don't cold-start. |
| 8 | **Domain** (optional) | DNS → hosting | e.g. nexusvpn.<domain>; update `WEB_ORIGIN` and `NEXT_PUBLIC_API_URL`. |

## Go-live steps (in order)

1. **Create the database** (Neon) and note the connection string.
2. **Deploy the API** (Render web service from this repo):
   - Build: `npm install && npm run build -w @nexus/api`
   - Start: `node apps/api/dist/main.js`
   - Env: `DATABASE_URL`, `JWT_SECRET`, `ADMIN_JWT_SECRET`, `WEB_ORIGIN`
     (Stripe/Mailgun vars can be added later — the API boots fine without them).
   - After first deploy: run `npx prisma migrate deploy` and `npx prisma db seed`
     (Render shell or a one-off job) to create tables and load the design's
     plans (Free / Premium), coupons (NEXUS60, WELCOME15) and site settings.
3. **Deploy the web app** with `NEXT_PUBLIC_API_URL=https://<api-host>/api`.
4. **Create the Stripe webhook**: Stripe Dashboard → Developers → Webhooks →
   Add endpoint `https://<api-host>/api/webhooks/stripe`, events:
   `checkout.session.completed`, `invoice.paid`, `invoice.payment_failed`,
   `customer.subscription.updated`, `customer.subscription.deleted`.
   Copy the signing secret into the API env as `STRIPE_WEBHOOK_SECRET`,
   add `STRIPE_SECRET_KEY` + web publishable key, redeploy both apps.
5. **Create the first admin**: open `https://<web-host>/admin/setup` and
   register the owner admin account (setup closes permanently after the
   first admin exists).
6. **Verify end-to-end with a real test purchase** (Stripe test mode first):
   signup → pricing → apply NEXUS60 → checkout → portal shows the active
   subscription and a paid invoice → cancel from the portal → admin console
   shows the subscription, invoice and audit entries.
7. **Review site settings** in Admin → Settings: brand name, support email
   (seeded default `support@nexusvpn.com` — change to a real inbox), and the
   marketing metrics copy (seeded from the Figma design's wording).
8. **Servers**: the network list comes from the free VPN Gate feed
   automatically. Add any owned/manual servers in Admin → Servers. Premium
   configs unlock only for active subscribers.

## Known Phase-1 limits (by design)

- VPN servers are the free VPN Gate pool (same MVP approach the owner
  approved for SwiftBird); owned WireGuard/OpenVPN infrastructure is a later
  phase.
- No iOS/Android apps in this phase — the portal is the product surface.
- Password-reset email requires Mailgun (item 6); without it the mailer is a
  logged no-op.
- Portal bandwidth/connection telemetry from the Figma design is not shown —
  there is no data source for it yet, and fake numbers are not displayed.
