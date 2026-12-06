# NEXUS VPN — API Contract (fixed for Phase 1)

Base URL (dev): API on http://localhost:4000, prefix `/api`. Web on http://localhost:3000.
All money is integer **cents** (USD). All JSON. Auth = `Authorization: Bearer <JWT>`.
Customer JWT and admin JWT are signed with different secrets (`JWT_SECRET`, `ADMIN_JWT_SECRET`) and carry a `kind` claim (`customer` / `admin`); each side rejects the other's tokens.

## Payments-not-configured state
If `STRIPE_SECRET_KEY` is unset, the API boots normally and:
- `GET /api/public/site` includes `"paymentsConfigured": false`
- `POST /api/billing/checkout` → `503 { "code": "PAYMENTS_NOT_CONFIGURED", "message": "..." }`
- No fake checkout URLs, no fake success anywhere.

## Public
- `GET /api/public/site` → `{ brandName, supportEmail, paymentsConfigured, metrics:[{label,value,sub}], features:[{title,text}], hero:{badge,title,subtitle,trustedBy}, faqs:[{q,a}] }` (from SiteSetting rows, seeded from design-seed.json)
- `GET /api/public/plans` → active plans `[{ id, slug, name, tagline, monthlyPriceCents, yearlyPriceCents, twoYearPriceCents, features[], highlighted, tier }]`. `tier` is `free` or `premium`. Billing periods used across the API: `"monthly" | "yearly" | "two_year"`. Seed (from the Figma design): Free — 0/0/0; Premium — monthly 999, yearly 4188 ($3.49/mo billed yearly), two_year 5976 ($2.49/mo billed every 2 years), highlighted. Marketing pricing renders three cards: Free, Premium·Yearly (highlighted), Premium·2-Year.
- `GET /api/public/servers` → `[{ id, name, country, countryCode, city, tier, speedMbps, loadPercent, sessions, protocol }]` — NO config material. Merged live VPN Gate feed + manual DB servers, only enabled ones. `protocol` is `"OPENVPN"` (all feed servers; VPN Gate is OpenVPN-only) or `"WIREGUARD"` (admin-managed servers only). WireGuard entries additionally carry `{ endpointHost, endpointPort, serverPublicKey, dnsServers, mtu, addressRange }` — the server public key is public by design; no private material is ever exposed.
- `POST /api/public/coupons/validate` `{ code, planId, period: "monthly"|"yearly"|"two_year" }` → server-side calc: `{ valid, code, planId, period, listPriceCents, discountCents, totalCents, reason? }`. Never trust a client-supplied price.

## Customer auth
- `POST /api/auth/signup` `{ name, email, password }` → `{ token, user:{id,name,email} }`. Password ≥ 8 chars, bcrypt/scrypt hash.
- `POST /api/auth/login` `{ email, password }` → same shape. 401 on bad credentials.
- `POST /api/auth/forgot-password` `{ email }` → always 200 `{ ok:true }` (no user enumeration). Creates a reset token (1h expiry); mailer sends only if Mailgun configured, otherwise the token is stored and the state is a documented no-op (log line only, never expose token in response).
- `POST /api/auth/reset-password` `{ token, password }` → 200 on success, 400 on invalid/expired token. Token single-use.
- `GET /api/auth/me` (customer JWT) → `{ id, name, email, createdAt }`

## Customer portal (customer JWT)
- `GET /api/portal/overview` → `{ user, subscription: null | { planName, planSlug, tier, status, period, currentPeriodEnd, cancelAtPeriodEnd }, deviceKeyCount }`
- `GET /api/portal/invoices` → `[{ id, number, amountCents, currency, status, description, createdAt, periodStart, periodEnd }]` (immutable records)
- `GET /api/portal/servers` → server list (same shape as public, incl. `protocol` + WireGuard fields) with `accessible: boolean` per server (free tier always accessible; premium only with active/trialing premium subscription)
- `GET /api/portal/servers/:id/config` → downloads an `.ovpn` file (`Content-Type: application/x-openvpn-profile`, attachment). 403 `{code:"PREMIUM_REQUIRED"}` for premium server without active premium sub. 404 unknown server.
- `GET /api/portal/servers/:id/wireguard-config?deviceKeyId=<id>` → downloads a WireGuard `.conf` file (`Content-Type: text/plain`, attachment) for the caller's device key on a WIREGUARD manual server. Creates the peer (keypair + tunnel IP) on first use. Same access rules as the .ovpn download: 403 `{code:"PREMIUM_REQUIRED"}` for premium server without active premium sub; 404 for unknown/non-WireGuard server or a device key that isn't the caller's active key; 400 `{code:"DEVICE_KEY_REQUIRED"}` when `deviceKeyId` is missing. The file contains the peer's client private key — it is the customer's own device credential.
- Device keys: `GET /api/portal/device-keys` → `[{ id, label, fingerprint, status, createdAt, lastUsedAt }]` (never return secret material after creation); `POST /api/portal/device-keys` `{ label }` → creates key, returns `{ id, label, fingerprint, secret, wireguardPeers }` — `secret` shown **once** in this response only. `wireguardPeers` is one entry per enabled WireGuard server: `{ serverId, serverName, clientPublicKey, tunnelIp, clientPrivateKey }`, with `clientPrivateKey` also shown **once** here (afterwards it exists only inside the downloaded .conf); `DELETE /api/portal/device-keys/:id` → revoke (status=revoked, WireGuard peers deleted, tunnel IPs freed); `POST /api/portal/device-keys/:id/rotate` → revokes old (peers deleted), issues new (secret + wireguardPeers once).

## Billing (customer JWT)
- `GET /api/billing/subscription` → current subscription or null (same shape as portal overview's subscription plus `stripeCustomerId` omitted — never expose Stripe ids to the client except status fields).
- `POST /api/billing/checkout` `{ planId, period, couponCode? }` → validates plan + coupon server-side, computes total, creates Stripe Checkout Session (mode=subscription, ad-hoc price_data with computed amount + plan name, metadata: userId, planId, period, couponCode) → `{ checkoutUrl }`. 503 when payments not configured. 400 on invalid coupon.
- `POST /api/billing/change-plan` `{ planId, period }` → if an active Stripe subscription exists, update it (Stripe subscription update with proration) and reflect locally; if payments not configured → 503. If the user has a manual/admin-granted premium, adjust the local record instead.
- `POST /api/billing/cancel` `{ atPeriodEnd: boolean }` → cancels via Stripe when applicable; local status updated (`canceled` or `cancelAtPeriodEnd=true`).

## Stripe webhook
- `POST /api/webhooks/stripe` — raw body, `stripe-signature` verified with `STRIPE_WEBHOOK_SECRET`. If Stripe not configured → 503. Idempotency: every event id stored in `WebhookEvent` (unique); duplicates return 200 without re-processing.
  - `checkout.session.completed` → mark subscription active, create immutable Invoice (status paid) from session amounts.
  - `invoice.paid` → renewal Invoice record + extend `currentPeriodEnd`.
  - `invoice.payment_failed` → subscription status `past_due`.
  - `customer.subscription.updated` / `customer.subscription.deleted` → sync status / `canceled`.
  - Invoices are insert-only: no update/delete endpoints or code paths mutate an invoice row after creation (except none at all).

## Admin (admin JWT; roles: `admin` full, `support` read-only + no settings/plans/coupons writes)
- `POST /api/admin/auth/setup` `{ name, email, password }` → only when zero admins exist (else 403). Creates role=admin.
- `POST /api/admin/auth/login` → `{ token, admin:{id,name,email,role} }`
- `GET /api/admin/auth/state` → `{ setupRequired: boolean }`
- `GET /api/admin/stats` → `{ users, activeSubscriptions, premiumUsers, invoices, revenueCents (sum of paid invoices), serversEnabled, couponsActive }` — real DB counts.
- Users: `GET /api/admin/users` (paginated, search), `GET /api/admin/users/:id`, `POST /api/admin/users/:id/grant-premium` `{ planId, days }` (creates/extends a manual subscription, source=admin), `POST /api/admin/users/:id/revoke-premium`.
- Plans: `GET/POST /api/admin/plans`, `PUT/DELETE /api/admin/plans/:id` (support role: GET only).
- Coupons: `GET/POST /api/admin/coupons`, `PUT/DELETE /api/admin/coupons/:id` — fields `{ code, type: "percent"|"fixed", value, expiresAt, maxRedemptions, planIds: [] (empty = all plans), active }`.
- `GET /api/admin/subscriptions`, `GET /api/admin/invoices`.
- Servers: `GET/POST /api/admin/servers`, `PUT/DELETE /api/admin/servers/:id` — manual servers `{ name, country, countryCode, city, tier, ovpnConfig, enabled, protocol, endpointHost, endpointPort, serverPublicKey, dnsServers, mtu, addressRange }` (`protocol` defaults to `"OPENVPN"`; the WireGuard fields apply when it is `"WIREGUARD"` and come from `deploy/WIREGUARD_SERVER_SETUP.sh` output — see WIREGUARD.md); plus `PUT /api/admin/servers/feed-overrides` for VPN Gate entries? Phase 1 simplification: manual servers in DB; VPN Gate feed entries can be overridden by creating a manual server with the same host — document this. Admin server list merges feed + manual with `source` field.
- Server peers (WireGuard): `GET /api/admin/servers/:id/peers` → `{ server:{id,name,protocol}, peers: [{ deviceKeyId, deviceLabel, userEmail, clientPublicKey, tunnelIp, createdAt }] }`; `?format=text` returns text/plain, one `<clientPublicKey> <tunnelIp>` line per peer — the input file for `deploy/wg-apply-peers.sh`. Never includes private keys.
- Settings: `GET /api/admin/settings` → all site settings + `stripeConfigured: boolean`, `mailgunConfigured: boolean` (booleans only, never secret values). `PUT /api/admin/settings` (admin role only).
- `GET /api/admin/audit-logs` → `[{ id, adminEmail, action, entity, entityId, details, createdAt }]`. Every admin mutation writes an audit row.

## Data model (Prisma, PostgreSQL)
User, AdminUser(role enum), Plan, Coupon, CouponRedemption, Subscription(source: stripe|admin, status enum), Invoice(immutable), ManualServer, SiteSetting(key/value json), AuditLog, DeviceKey, PasswordResetToken, WebhookEvent, WireGuardPeer.
ManualServer carries `protocol` (enum `OPENVPN | WIREGUARD`, default OPENVPN) and, for WireGuard: `endpointHost`, `endpointPort` (default 51820), `serverPublicKey`, `dnsServers` (default `1.1.1.1`), `mtu` (default 1420), `addressRange` (default `10.8.0.0/24`).
WireGuardPeer = one device key on one WireGuard server: `{ deviceKeyId, serverId, clientPublicKey, clientPrivateKeyEncrypted, tunnelIp, createdAt }`, unique on `(deviceKeyId, serverId)` and `(serverId, tunnelIp)`. The client private key is AES-256-GCM encrypted at rest (key from `WG_ENCRYPTION_KEY`, falling back to `JWT_SECRET`); keypairs are X25519 generated server-side with Node crypto (see WIREGUARD.md).
Subscription statuses: `active | trialing | past_due | canceled | incomplete | none`.
Server-side pricing service is the single place totals are computed; checkout and coupon-validate both call it.

## VPN Gate feed
`GET https://www.vpngate.net/api/iphone/` CSV (lines start with `*`/`#` headers; columns include HostName, IP, CountryLong, CountryShort, NumVpnSessions, Speed, Ping, OpenVPN_ConfigData_Base64). Cache 30 min in memory; on fetch failure serve last good cache; if no cache, serve manual DB servers only. Free/premium split: top portion by score/speed = free, remainder premium — deterministic rule: sort by Speed desc; first 15 = free tier, rest premium (documented in code + README). Config download decodes the base64 config for feed servers; manual servers use their stored ovpnConfig.
