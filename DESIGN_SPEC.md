# NEXUS VPN — Complete Design Spec (extracted from Figma)

- **Source:** Figma file `XO8sMcKO5HENwvrWkK5chQ`, brand "◈ NEXUS VPN"
- **Extraction method:** Figma MCP CLI — `get_metadata` (all pages + full frame trees), `get_design_context` (Website Desktop 4:2, Customer Desktop 4:149, Admin content 4:344, Admin Mobile 4:469, Admin sidebar 4:312), `get_variable_defs` (all canvases)
- **Extracted:** 2026-12-03
- **Scope of the file:** 3 pages/canvases, 9 top-level frames (Desktop + Tablet + Mobile for each of Website, Customer Portal, Admin). There are **no** other pages, no separate login/signup/checkout screens, no FAQ screen, and no Privacy/Terms body copy in the file (see "Not in the design" at the end).

---

## 1. File / page inventory

| Page (canvas) node | Page name | Top-level frames |
|---|---|---|
| `0:1` | 01 · Website | `4:2` Website · Desktop (1440×1600), `4:116` Website · Mobile (390×768), `4:579` Website · Tablet (768×1195) |
| `4:148` | 02 · Customer Portal | `4:149` Customer Dashboard · Desktop (1440×1053), `4:264` Customer Dashboard · Mobile (390×784), `4:515` Customer Dashboard · Tablet (768×686) |
| `4:300` | 03 · Admin Control Center | `4:301` Admin Dashboard · Desktop (1440×1220), `4:469` Admin Dashboard · Mobile (390×876), `4:654` Admin Dashboard · Tablet (768×1020) |

Owner-flagged nodes `4:148` and `4:300` are the Customer Portal and Admin canvas roots respectively.

---

## 2. Brand

- **Wordmark:** `◈ NEXUS` + `VPN` — rendered as two text runs: "◈ NEXUS" in white, "VPN" in cyan `#45c8f5` (desktop nav: 22px / 11px). Footer lockup: "◈ NEXUS VPN" (single run, 18px bold white).
- **Brand tagline (footer):** "Privacy for a world without borders."
- **Hero headline:** "Your privacy. Without borders."
- **Voice:** short, confident, privacy-first. Badges are ALL-CAPS with `·` separators.

## 3. Colors (hex — verified from `get_design_context`)

> **No Figma variables exist in this file** — `get_variable_defs` returned `{}` for frames 4:2, 4:149 and 4:301. All colors below are hard-coded fills/text colors taken from the design-context output.

| Token (inferred role) | Hex | Where used |
|---|---|---|
| Page background | `#071426` | Root background of every frame (website, portal, admin) |
| Hero panel background | `#0a1b31` | Hero section (4:16) |
| Card / panel background | `#0d2038` | Metric cards, feature cards, pricing cards (Free & 2-Year), sidebar, bandwidth panel, subscription card, KPI cards, admin panels |
| Elevated / highlighted card | `#112d50` | **Premium pricing card (highlighted)**, Network scale panel, Promotion banner, Secure-connection panel |
| Badge background | `#12345c` | Hero badge, "LIMITED-TIME OFFER" badge |
| Secondary button background | `#1a3859` | "Explore Premium", "Choose plan" (Free & 2-Year), "Disconnect" |
| Primary button / accent blue | `#287bff` | "Get protected", "Start free", "Get Premium", "Change location", chart bars |
| Selected nav background | `#153d70` | Selected sidebar item (Customer "Overview", Admin "Dashboard") |
| Primary text | `#f4f8ff` | Headings, values, button labels |
| Secondary / muted text | `#91a6c1` | Nav links, body copy, labels, subtext |
| Cyan accent | `#45c8f5` | "VPN" in wordmark, badge text, last revenue chart bar |
| Success green (text) | `#31d6a0` | Metric sub-values, status text (CONNECTED, PAID, ACTIVE, HEALTHY, LIVE DATA), KPI deltas |
| Success badge background | `#0e3c3a` | Status pills: PREMIUM ACTIVE, CONNECTED, PAID, ACTIVE |
| Warning amber (text) | `#f8d77a` | PENDING status, DEGRADED server status |
| Warning badge background | `#4a3a16` | PENDING pill (admin transactions) |
| Admin badge background | `#352a72` | "ADMIN" pill (admin mobile header) |
| Admin badge text | `#b8adff` | "ADMIN" pill text |

- **Charts:** bars are `#287bff` (rounded 5px); the final/highest revenue bar is `#45c8f5`. Customer bandwidth bars all `#287bff`.
- **Corner radius:** `14px` on essentially every card, panel, button, badge and pill; `5px` on chart bars.
- **Layout constants (desktop):** page padding 24px, section gap 18px, card padding 16–22px, buttons 40px tall with 12px padding, status pills 29px tall with 8px padding.

## 4. Typography

- **Font family: Inter** — only two styles are used anywhere: **Inter Bold** (headings, values, buttons, labels, badges) and **Inter Regular** (body copy, nav links, subtext). No other fonts/weights appear in the extracted contexts.
- **Type scale observed (desktop):**
  - Hero H1: **58px Bold** (two lines: "Your privacy." / "Without borders.")
  - Section headings (Features / Network / Pricing / portal & admin page titles): **26px Bold** ("Platform overview" 26–31px box)
  - Panel headings: 17–18px Bold; plan names 18px Bold
  - Hero subtitle: 18px Regular, muted `#91a6c1`
  - Body / nav / buttons: 13px (buttons Bold, nav Regular)
  - Secondary text: 12px Regular muted
  - Badge / status pill text: 11px Bold, ALL-CAPS
  - Sidebar group labels (WORKSPACE, ACCOUNT, OVERVIEW…): 10–11px Bold, ALL-CAPS, muted
  - Metric values: 25px Bold; pricing amounts: **30px Bold**; network "6,200+": 36px Bold; admin revenue figure: 28–34px Bold
- Tablet/Mobile scale down proportionally (e.g. mobile hero ≈ 317px-wide two-line headline, admin mobile page title 24px).

---

## 5. Global elements

### Marketing nav (desktop, 4:3)
- Left: wordmark "◈ NEXUS" + "VPN"
- Links: **Features · Network · Pricing · Support**
- Right: "Log in" (text link) + primary button **"Get protected"**

### Footer (desktop, 4:111) — single row, this is the entire footer in the design
- "◈ NEXUS VPN"
- "Privacy for a world without borders."
- "Product · Pricing · Privacy · Support"
- "© 2026 NEXUS VPN"

> There is no multi-column footer, no social icons, and no Privacy/Terms page copy in the file — "Privacy" appears only as this footer link word.

---

## 6. Screen 1 — Website · Desktop (`0:1` / `4:2`, 1440×1600) — marketing landing page

Sections in order:

### 6.1 Marketing navigation (4:3)
As §5. Button: "Get protected".

### 6.2 Hero section (4:16, panel bg `#0a1b31`)
- Badge (bg `#12345c`, cyan text): **"NEXT-GEN PRIVACY · 30-DAY GUARANTEE"**
- H1: **"Your privacy. Without borders."**
- Subtitle: "One tap to a safer, faster, more open internet. Protect every device with next-generation VPN security."
- CTAs: primary **"Start free — no card required"** · secondary **"Explore Premium"**
- Social proof line: "Trusted by 2.4M+ privacy-conscious people worldwide"
- Proof-point metric cards (label / value / sub):
  1. GLOBAL LOCATIONS / **90+** / "60 countries"
  2. NETWORK SPEED / **10 Gbps** / "High-speed servers"
  3. ENCRYPTION / **AES-256** / "Audited security"

> ⚠️ Design inconsistency to note: the hero card says 90+ = locations in **60 countries**, while the Network section (§6.4) says **90+ countries / 160+ locations**. Both are recorded verbatim as designed.

### 6.3 Features section (4:40)
- Heading: "Privacy that moves with you"
- Sub: "Powerful protection, designed to feel effortless."
- 4 cards (title / text):
  1. "◉ Bank-grade encryption" / "Keep personal data private on every network."
  2. "◌ No-logs promise" / "Your browsing activity stays yours."
  3. "↗ Built for speed" / "Optimized routes and 10 Gbps servers."
  4. "⛨ Always-on safety" / "Kill switch and leak protection."

### 6.4 Network section (4:56)
- Heading: "A global network, one tap away"
- Sub: "6,200+ servers · 90+ countries · 160+ locations"
- Left panel (bg `#112d50`): big value **"6,200+"**, "servers worldwide", badge **"ALL SYSTEMS OPERATIONAL"**
- Right panel "Popular locations":
  - "🇺🇸 United States · 1,240 servers"
  - "🇬🇧 United Kingdom · 320 servers"
  - "🇯🇵 Japan · 180 servers"
  - "🇩🇪 Germany · 290 servers"

### 6.5 Pricing section (4:70)
- Heading: "Choose your protection"
- Sub: "Start free or unlock the full NEXUS experience."
- 3 cards, each 300px wide. **All three cards list the identical feature set** in the design:
  "✓ Encrypted connections" · "✓ Global server access" · "✓ 24/7 support"

| Card | Price copy | Button | Style |
|---|---|---|---|
| **Free** | "$0" + "forever" | "Choose plan" | card `#0d2038`, secondary button `#1a3859` |
| **Premium** ⭐ highlighted | "$3.49" + "/ month · billed yearly" | "Get Premium" | **card `#112d50` (elevated), primary button `#287bff`** — no "most popular" badge text exists; highlighting is purely the lighter card + primary button |
| **2-Year** | "$2.49" + "/ month · billed every 2 years" | "Choose plan" | card `#0d2038`, secondary button |

- There is **no monthly/yearly toggle** in the design; billing period is baked into each card.
- Cross-check totals (from portal/admin): Premium yearly = **$41.88/year** (= $3.49 × 12); 2-Year total = **$59.76** (= $2.49 × 24). Admin also lists a **Premium · Monthly at $9.99** that does **not** appear on the marketing page (see §9.5).

### 6.6 Promotion banner (4:104, bg `#112d50`)
- Badge: "LIMITED-TIME OFFER"
- Heading: "Save 60% on your first year"
- Text: "Use code NEXUS60 at checkout. Offer terms apply."
- Button: "Claim offer"
- (Coupon **NEXUS60** is the same code shown applied in the customer portal and active in admin.)

### 6.7 Footer (4:111)
As §5.

---

## 7. Screen 2 — Website · Mobile (`4:116`, 390×768)

Condensed hero-only variant:
- Mobile nav: "◈ NEXUS" + hamburger "☰"
- Badge: **"30-DAY MONEY-BACK GUARANTEE"** (note: wording differs from desktop badge)
- H1: "Your privacy. Without borders."
- Sub: "One tap to a safer, faster, more open internet." (shortened — no second sentence)
- Buttons stacked: "Start free — no card required", "Explore Premium"
- Metric cards (2 only): LOCATIONS / 90+ / "60 countries" · SPEED / 10 Gbps / "Fast network"
- "Choose your protection" heading + **only the Premium card** ($3.49 / month · billed yearly, same 3 features, "Get Premium")
- No features/network/footer sections on mobile.

## 8. Screen 3 — Website · Tablet (`4:579`, 768×1195)

- Nav: "◈ NEXUS VPN" (single run), links Features/Network/Pricing/Support, button "Get protected"
- Hero: same badge "NEXT-GEN PRIVACY · 30-DAY GUARANTEE", same H1 and full subtitle, same 2 CTAs; proof cards without labels: 90+ / "60 countries", 10 Gbps / "High-speed servers", AES-256 / "Audited security" (no "Trusted by" line)
- Features 2×2 grid with **shortened copy**: "Bank-grade encryption" / "Private on every network." · "No-logs promise" / "Your activity stays yours." · "Built for speed" / "Optimized routes." · "Always-on safety" / "Leak protection." (no icons/glyphs on tablet)
- Pricing: compact cards (price-first, no plan-name heading row): Free "$0" / "Forever" / "✓ Encrypted connection" / button "Choose free" · Premium "$3.49" / "/ month · billed yearly" / "✓ Full speed and all locations" / "Get Premium" · 2-Year "$2.49" / "/ month · billed every 2 years" / "✓ Best long-term value" / "Choose plan"
- Promotion: "LIMITED-TIME OFFER", "Save 60% on your first year", "Use code NEXUS60 at checkout." (no "Offer terms apply."), "Claim offer"
- No network section, no footer on tablet.

---

## 9. Screen 4 — Customer Dashboard · Desktop (`4:148` / `4:149`, 1440×1053) — customer portal

### 9.1 Topbar (4:150)
"◈ NEXUS" · "CUSTOMER PORTAL" (cyan, 10px bold) · "Help center" · user chip "Alex Morgan · Premium"

### 9.2 Sidebar (4:156, 236px, bg `#0d2038`)
- Group **WORKSPACE**: ● Overview (selected, bg `#153d70`) · ◦ VPN servers · ◦ My devices · ◦ Downloads
- Group **ACCOUNT**: ◦ Subscription · ◦ Billing & invoices · ◦ Security settings · ◦ Support tickets

### 9.3 Main content
**Welcome row:** "Good evening, Alex" / "Your digital life is protected. Here's your account at a glance." + status pill **"PREMIUM ACTIVE"** (green on `#0e3c3a`)

**Account metric cards:**
| Label | Value | Sub |
|---|---|---|
| PLAN | Premium | Renews Jan 14, 2027 |
| DATA PROTECTED | 284.6 GB | This billing period |
| DEVICES | 4 of 10 | 6 slots available |
| SECURITY | Excellent | 2FA enabled |

**Secure connection panel** (bg `#112d50`): title "Secure connection" + pill "CONNECTED" · "🇺🇸 United States · New York" · "WireGuard · US-NY-042 · 18 ms latency" · buttons "Disconnect" (secondary) / "Change location" (primary) · footnote "Your real IP is hidden · Kill switch enabled"

**Bandwidth usage panel:** label "BANDWIDTH THIS MONTH" · "284.6 GB" · "↑ 182.4 GB downloaded" · "↓ 102.2 GB uploaded" · 8-bar usage chart (blue bars, 30px wide, 5px radius)

**Quick connect panel:** "Find your next location" / "Search 6,200+ servers across 90+ countries." · search field placeholder "Search country or city…" · rows "🇺🇸 United States · 18 ms", "🇬🇧 United Kingdom · 82 ms", "🇸🇬 Singapore · 164 ms" · link "Browse all servers →"

**Subscription card:** "Your Premium plan" · "$41.88 / year" · "Next payment · Jan 14, 2027" · "Coupon NEXUS60 applied · 60% off" · button "Manage subscription"

**Recent activity table** (columns ACTIVITY / DATE / STATUS):
| Activity | Date | Status |
|---|---|---|
| Premium annual renewal | Dec 01, 2026 | PAID |
| New device · macOS | Nov 28, 2026 | SECURE |
| Invoice #NX-2026-1182 | Nov 01, 2026 | "Download PDF →" (link, no pill) |

## 10. Screen 5 — Customer Dashboard · Mobile (`4:264`, 390×784)
- Header "◈ NEXUS" + "☰"; "Good evening, Alex"; pill "PREMIUM ACTIVE"
- Connection card: "Secure connection" + "CONNECTED", "🇺🇸 United States · New York", "WireGuard · 18 ms" (no server code), buttons "Disconnect", "Change location" (stacked)
- Metrics: DATA / "284 GB" / "This month" · DEVICES / "4 / 10" / "Active"
- "Quick locations" list: US 18 ms · UK 82 ms · Singapore 164 ms
- "Subscription": "Premium annual · Renews Jan 14, 2027" + button "Manage subscription"
- No sidebar, bandwidth chart, or activity table on mobile.

## 11. Screen 6 — Customer Dashboard · Tablet (`4:515`, 768×686)
- Header: "◈ NEXUS" · "CUSTOMER PORTAL" · "Alex Morgan · Premium"
- Welcome: "Good evening, Alex" / "Your account is protected." (shortened) + "PREMIUM ACTIVE"
- Metrics (3, no SECURITY card): PLAN Premium / Renews Jan 14, 2027 · DATA PROTECTED 284.6 GB / This billing period · DEVICES 4 of 10 / 6 slots available
- Connection panel: same as desktop ("WireGuard · US-NY-042 · 18 ms latency", Disconnect / Change location); Bandwidth panel without chart (284.6 GB, ↑182.4 / ↓102.2 GB)
- Quick connect (no search field): US/UK/Singapore rows + "Browse all servers →"; Subscription: "$41.88 / year", "Next payment · Jan 14, 2027", "NEXUS60 · 60% off", "Manage subscription"
- **Bottom navigation bar** (instead of sidebar): Overview · VPN servers · Devices · Downloads · Billing · Security · Support

---

## 12. Screen 7 — Admin Dashboard · Desktop (`4:300` / `4:301`, 1440×1220) — admin console

### 12.1 Topbar (4:302)
"◈ NEXUS" · pill "ADMIN CONSOLE" · "Platform operations" · search placeholder "Search users, invoices, servers…" · status pill "SYSTEM HEALTHY" · user "Jordan Lee · Super admin"

### 12.2 Sidebar (4:312, 236px)
- **OVERVIEW:** ● Dashboard (selected) · ◦ Analytics & reports
- **CUSTOMERS:** ◦ Users · ◦ Subscriptions · ◦ Payments & invoices
- **COMMERCE:** ◦ Plans & pricing · ◦ Discounts & coupons · ◦ Promotions & banners
- **INFRASTRUCTURE:** ◦ VPN servers · ◦ Network health
- **SYSTEM:** ◦ Roles & permissions · ◦ Audit logs · ◦ Settings

### 12.3 Main content
**Heading:** "Platform overview" / "Monitor growth, revenue and infrastructure health." + pill "LIVE DATA · DEC 03, 2026"

**KPI cards:**
| Label | Value | Delta |
|---|---|---|
| MONTHLY RECURRING REVENUE | $284,920 | +12.8% vs last month |
| ACTIVE SUBSCRIBERS | 18,642 | +8.4% vs last month |
| TOTAL USERS | 42,891 | +14.2% vs last month |
| PAYMENT SUCCESS | 98.7% | +0.6% vs last month |

**Revenue performance panel:** "Revenue performance" · "$284,920" · "Recurring revenue · +12.8%" · 7-bar chart (blue `#287bff`, last bar cyan `#45c8f5`)

**Subscription mix panel:** "Plan distribution" · "18,642" · "Active subscriptions" · "FREE · 32%" · "PREMIUM · 54%" · "2-YEAR · 14%" · "Churn rate 2.1%"

**Plans & pricing panel:** heading "Plans & pricing" + button "＋ New plan"; rows (all status "Active"):
| Plan variant | Price |
|---|---|
| Premium · Monthly | $9.99 |
| Premium · Yearly | $41.88 |
| Premium · 2-Year | $59.76 |
Footer link row: "Edit prices · Schedule changes · Version history →"

**Promotions & coupons panel:** heading "Active promotions" + button "＋ Create coupon"
- "NEXUS60 · 60% off · Ends Dec 31, 2026" — pill ACTIVE
- "WELCOME15 · $15 off · 500 uses left" — pill ACTIVE
- Footer link row: "Usage limits · Expiry rules · Eligible plans →"

**Recent transactions table** (columns CUSTOMER / TRANSACTION / AMOUNT / GATEWAY / STATUS):
| Customer | Transaction | Amount | Gateway | Status |
|---|---|---|---|---|
| Alex Morgan | TXN-883120 | $41.88 | Stripe | SUCCEEDED |
| Taylor Kim | TXN-883119 | $9.99 | Stripe | SUCCEEDED |
| Sam Rivera | TXN-883118 | $59.76 | LocalPay | PENDING (amber) |

**VPN server health panel** ("VPN infrastructure"):
- "🇺🇸 US-East · 420 servers" — HEALTHY
- "🇬🇧 UK-London · 180 servers" — HEALTHY
- "🇸🇬 SG-Singapore · 96 servers" — DEGRADED (amber text)

**Audit log panel** ("Security events"):
- "Admin role updated · 14:22"
- "Price changed · Premium Yearly · 13:48"
- "Coupon NEXUS60 created · 11:06"
- Link: "View audit log →"

> Note: the admin design is a **single dashboard screen** — the sidebar sections (Users, Subscriptions, Servers, Settings, etc.) have no separate designed screens in the file; all admin functionality shown lives on this one overview screen (plus its tablet/mobile condensations).

## 13. Screen 8 — Admin Dashboard · Mobile (`4:469`, 390×876)
- Header: "◈ NEXUS" + pill "ADMIN" (bg `#352a72`, text `#b8adff`)
- "Platform overview" / "Dec 03, 2026 · Live data"
- KPI cards (abbreviated): MRR "$284.9k" +12.8% · USERS "42.9k" +14.2% · SUBSCRIBERS "18.6k" +8.4% · PAYMENT SUCCESS "98.7%" +0.6%
- "Plans & pricing": Premium · Monthly $9.99 · Premium · Yearly $41.88 · button "Manage pricing" (no 2-Year row)
- "Active coupons": "NEXUS60 · 60% off · Ends Dec 31" · "WELCOME15 · $15 off · 500 uses left" · button "Create coupon"
- "Server health": "🇺🇸 US-East · Healthy" · "🇬🇧 UK-London · Healthy" · "🇸🇬 SG-Singapore · Degraded"
- No sidebar, transactions, or audit log on mobile.

## 14. Screen 9 — Admin Dashboard · Tablet (`4:654`, 768×1020)
- Topbar: "◈ NEXUS" · pill "ADMIN CONSOLE" · "Platform overview" · "Jordan Lee · Super admin" (no search, no SYSTEM HEALTHY pill)
- KPI cards: same 4 as desktop, full values ($284,920 / 18,642 / 42,891 / 98.7%), deltas shortened to "+12.8%" etc. (no "vs last month")
- Revenue performance (6 bars) + Plan distribution (FREE 32% / PREMIUM 54% / 2-YEAR 14%, "Churn · 2.1%")
- Plans & pricing: "New plan" button; rows "Premium monthly $9.99", "Premium yearly $41.88", "Premium 2-year $59.76" (lowercase styling in names)
- Coupons: "Create" button; "NEXUS60 · 60% off" / "Ends Dec 31, 2026 · Active"; "WELCOME15 · $15 off" / "500 uses remaining · Active"
- Recent transactions table (columns CUSTOMER / REFERENCE / AMOUNT / STATUS — no GATEWAY column): same 3 rows/amounts as desktop
- Server health + audit log side by side: "VPN server health" (US-East 420 · Healthy, UK-London 180 · Healthy, SG-Singapore 96 · Degraded) · "Recent security events" ("Admin role updated · 14:22", "Price changed · 13:48", "Coupon NEXUS60 created · 11:06")
- No sidebar on tablet.

---

## 15. Consolidated pricing truth table (all screens)

| Variant | Amount | Evidence |
|---|---|---|
| Free | $0 forever | Marketing desktop/tablet/mobile |
| Premium · Monthly | **$9.99 / month** | Admin desktop/tablet/mobile price rows only — NOT on marketing page |
| Premium · Yearly | **$3.49 / month, billed yearly = $41.88 / year** | Marketing card; customer subscription card "$41.88 / year"; admin row $41.88 |
| Premium · 2-Year | **$2.49 / month, billed every 2 years = $59.76 total** | Marketing card; admin row $59.76 |
| Coupon NEXUS60 | 60% off, ends Dec 31, 2026 | Promo banner ("Save 60% on your first year", "Use code NEXUS60 at checkout. Offer terms apply."), portal ("Coupon NEXUS60 applied · 60% off"), admin |
| Coupon WELCOME15 | $15 off, 500 uses left | Admin only |

Plan feature list (marketing, identical on all 3 cards): Encrypted connections · Global server access · 24/7 support.
Sample-persona data in the design: customer "Alex Morgan · Premium", admin "Jordan Lee · Super admin", sample customers Alex Morgan / Taylor Kim / Sam Rivera.

## 16. Marketing numbers (verbatim design copy — not verified real-world data)
- "Trusted by 2.4M+ privacy-conscious people worldwide"
- 90+ (hero: "GLOBAL LOCATIONS", sub "60 countries") vs Network: "6,200+ servers · 90+ countries · 160+ locations"
- 10 Gbps servers; AES-256 encryption
- Popular locations: US 1,240 · Germany 290 · UK 320 · Japan 180 servers
- Admin sample metrics: MRR $284,920; 18,642 active subscribers; 42,891 total users; 98.7% payment success; churn 2.1%; plan mix Free 32% / Premium 54% / 2-Year 14%

## 17. Not in the design (confirmed absent from the file)
- **No FAQ section/questions anywhere** — no FAQ copy exists to seed.
- **No Privacy Policy / Terms of Service body copy** — only the footer link word "Privacy".
- No login, signup, checkout, forgot-password, server-list, device-management, settings, support-ticket, users/subscriptions/servers admin sub-screens — only the 9 frames listed in §1.
- No monthly/yearly pricing toggle; no "Most popular" badge text (Premium highlighting is visual only: `#112d50` card + primary-blue button).
- No Figma design variables/tokens (`get_variable_defs` = `{}` on all canvases); no gradients observed — flat dark-navy surfaces.
- No logo asset beyond the "◈" glyph + Inter Bold text wordmark.

## 18. Access notes
- All 3 pages and all 9 frames were fully enumerated via `get_metadata`; full copy above is from those trees (text node names = visible copy in this file, cross-checked against `get_design_context` rendered text for Website Desktop, Customer Desktop, Admin content/sidebar/mobile).
- One transient Figma MCP Starter-plan rate-limit error occurred on the first full Admin Desktop `get_design_context` call; it was recovered by fetching the admin frame in parts (4:344 content, 4:312 sidebar, 4:469 mobile), so admin colors/copy are fully covered. Admin topbar (4:302) colors were not separately context-fetched, but its copy is complete from metadata and it uses the same palette family as the rest of the file.
