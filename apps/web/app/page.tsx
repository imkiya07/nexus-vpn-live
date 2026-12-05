"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api, flagEmoji } from "@/lib/api";
import type { Plan, PublicServer, SiteData } from "@/lib/types";
import {
  MarketingNav,
  MarketingFooter,
} from "@/components/MarketingChrome";
import {
  Pill,
  PrimaryButton,
  SecondaryButton,
  Loading,
} from "@/components/ui";
import { PricingCards } from "@/components/PricingCards";

const FALLBACK_FEATURES = [
  { title: "◉ Bank-grade encryption", text: "Keep personal data private on every network." },
  { title: "◌ No-logs promise", text: "Your browsing activity stays yours." },
  { title: "↗ Built for speed", text: "Optimized routes and 10 Gbps servers." },
  { title: "⛨ Always-on safety", text: "Kill switch and leak protection." },
];

const FALLBACK_METRICS = [
  { label: "GLOBAL LOCATIONS", value: "90+", sub: "60 countries" },
  { label: "NETWORK SPEED", value: "10 Gbps", sub: "High-speed servers" },
  { label: "ENCRYPTION", value: "AES-256", sub: "Audited security" },
];

export default function HomePage() {
  const [site, setSite] = useState<SiteData | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [servers, setServers] = useState<PublicServer[] | null>(null);
  const [serversError, setServersError] = useState(false);

  useEffect(() => {
    api.getSite().then(setSite).catch(() => setSite(null));
    api.getPlans().then(setPlans).catch(() => setPlans([]));
    api
      .getPublicServers()
      .then(setServers)
      .catch(() => {
        setServers([]);
        setServersError(true);
      });
  }, []);

  const hero = site?.hero ?? {
    badge: "NEXT-GEN PRIVACY · 30-DAY GUARANTEE",
    title: "Your privacy. Without borders.",
    subtitle:
      "One tap to a safer, faster, more open internet. Protect every device with next-generation VPN security.",
    trustedBy: "Trusted by 2.4M+ privacy-conscious people worldwide",
  };
  const metrics = site?.metrics?.length ? site.metrics : FALLBACK_METRICS;
  const features = site?.features?.length ? site.features : FALLBACK_FEATURES;

  const popular = useMemo(() => {
    if (!servers) return [];
    const byCountry = new Map<string, { country: string; code: string; count: number }>();
    for (const s of servers) {
      const cur = byCountry.get(s.country) ?? {
        country: s.country,
        code: s.countryCode,
        count: 0,
      };
      cur.count += 1;
      byCountry.set(s.country, cur);
    }
    return [...byCountry.values()].sort((a, b) => b.count - a.count).slice(0, 4);
  }, [servers]);

  return (
    <div className="min-h-screen bg-page">
      <MarketingNav />
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-[18px] px-6 pb-10">
        {/* Hero */}
        <section className="rounded-[14px] bg-hero px-6 py-12 md:px-12">
          <Pill tone="badge">{hero.badge}</Pill>
          <h1 className="mt-6 max-w-2xl text-[40px] font-bold leading-tight md:text-[58px]">
            {hero.title}
          </h1>
          <p className="mt-4 max-w-xl text-[18px] text-muted">{hero.subtitle}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <PrimaryButton href="/signup">Start free — no card required</PrimaryButton>
            <SecondaryButton href="/pricing">Explore Premium</SecondaryButton>
          </div>
          <p className="mt-6 text-muted">{hero.trustedBy}</p>
          <div className="mt-8 grid gap-[18px] sm:grid-cols-3">
            {metrics.map((m) => (
              <div key={m.label} className="rounded-[14px] bg-card p-5">
                <p className="text-[11px] font-bold uppercase tracking-wide text-muted">
                  {m.label}
                </p>
                <p className="mt-2 text-[25px] font-bold">{m.value}</p>
                <p className="text-success">{m.sub}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Features */}
        <section id="features" className="py-6">
          <h2 className="text-[26px] font-bold">Privacy that moves with you</h2>
          <p className="mt-1 text-muted">
            Powerful protection, designed to feel effortless.
          </p>
          <div className="mt-6 grid gap-[18px] sm:grid-cols-2 lg:grid-cols-4">
            {features.map((f) => (
              <div key={f.title} className="rounded-[14px] bg-card p-5">
                <h3 className="text-[15px] font-bold">{f.title}</h3>
                <p className="mt-2 text-muted">{f.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Network — live server data */}
        <section id="network" className="py-6">
          <h2 className="text-[26px] font-bold">A global network, one tap away</h2>
          <p className="mt-1 text-muted">
            {servers && servers.length > 0
              ? `${servers.length} servers available right now`
              : "6,200+ servers · 90+ countries · 160+ locations"}
          </p>
          <div className="mt-6 grid gap-[18px] lg:grid-cols-2">
            <div className="rounded-[14px] bg-elevated p-6">
              <p className="text-[36px] font-bold">
                {servers ? servers.length : "6,200+"}
              </p>
              <p className="text-muted">servers worldwide</p>
              <div className="mt-4">
                <Pill>ALL SYSTEMS OPERATIONAL</Pill>
              </div>
            </div>
            <div className="rounded-[14px] bg-card p-6">
              <h3 className="text-[17px] font-bold">Popular locations</h3>
              {servers === null ? (
                <Loading label="Loading live server list…" />
              ) : serversError || servers.length === 0 ? (
                <p className="mt-4 text-warning">
                  Server list unavailable right now. Please check back shortly —
                  we never show placeholder locations.
                </p>
              ) : (
                <>
                  <ul className="mt-4 flex flex-col gap-3">
                    {popular.map((p) => (
                      <li key={p.country} className="flex justify-between">
                        <span>
                          {flagEmoji(p.code)} {p.country}
                        </span>
                        <span className="text-muted">
                          {p.count} server{p.count === 1 ? "" : "s"}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-5 max-h-64 overflow-auto">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="text-[11px] font-bold uppercase text-muted">
                          <th className="py-2">Location</th>
                          <th className="py-2">Speed</th>
                          <th className="py-2">Load</th>
                          <th className="py-2">Tier</th>
                        </tr>
                      </thead>
                      <tbody>
                        {servers.slice(0, 25).map((s) => (
                          <tr key={s.id} className="border-t border-secondary-btn">
                            <td className="py-2">
                              {flagEmoji(s.countryCode)} {s.country} · {s.city}
                            </td>
                            <td className="py-2 text-muted">
                              {s.speedMbps > 0
                                ? `${(s.speedMbps / 1000).toFixed(1)} Gbps`
                                : "—"}
                            </td>
                            <td className="py-2 text-muted">{s.loadPercent}%</td>
                            <td className="py-2">
                              {s.tier === "premium" ? (
                                <span className="text-cyan">Premium</span>
                              ) : (
                                <span className="text-success">Free</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="py-6">
          <h2 className="text-[26px] font-bold">Choose your protection</h2>
          <p className="mt-1 text-muted">
            Start free or unlock the full NEXUS experience.
          </p>
          <div className="mt-6">
            {plans.length > 0 ? (
              <PricingCards plans={plans} />
            ) : (
              <p className="text-muted">
                Pricing is unavailable right now. Please try again shortly.
              </p>
            )}
          </div>
          <p className="mt-4 text-muted">
            Looking for monthly billing?{" "}
            <Link href="/pricing" className="text-cyan hover:underline">
              See the full pricing page →
            </Link>
          </p>
        </section>

        {/* Promotion banner */}
        <section className="rounded-[14px] bg-elevated p-6 md:p-8">
          <Pill tone="badge">LIMITED-TIME OFFER</Pill>
          <h2 className="mt-4 text-[26px] font-bold">
            Save 60% on your first year
          </h2>
          <p className="mt-1 text-muted">
            Use code NEXUS60 at checkout. Offer terms apply.
          </p>
          <div className="mt-5">
            <PrimaryButton href="/pricing">Claim offer</PrimaryButton>
          </div>
        </section>

        {/* Support */}
        <section id="support" className="rounded-[14px] bg-card p-6 md:p-8">
          <h2 className="text-[26px] font-bold">Support</h2>
          <p className="mt-1 text-muted">
            Real help from the NEXUS team, 24/7.
          </p>
          <div className="mt-5 grid gap-[18px] md:grid-cols-3">
            <div>
              <h3 className="font-bold">Email us</h3>
              <p className="mt-1 text-muted">
                {site?.supportEmail ? (
                  <a
                    href={`mailto:${site.supportEmail}`}
                    className="text-cyan hover:underline"
                  >
                    {site.supportEmail}
                  </a>
                ) : (
                  "Support email unavailable right now."
                )}
              </p>
            </div>
            <div>
              <h3 className="font-bold">Account help</h3>
              <p className="mt-1 text-muted">
                Manage devices, downloads and billing from your{" "}
                <Link href="/portal" className="text-cyan hover:underline">
                  customer portal
                </Link>
                .
              </p>
            </div>
            <div>
              <h3 className="font-bold">Legal</h3>
              <p className="mt-1 text-muted">
                Read our{" "}
                <Link href="/privacy" className="text-cyan hover:underline">
                  Privacy Policy
                </Link>{" "}
                and{" "}
                <Link href="/terms" className="text-cyan hover:underline">
                  Terms of Service
                </Link>
                .
              </p>
            </div>
          </div>
          {site && site.faqs.length > 0 && (
            <div className="mt-6 flex flex-col gap-4">
              {site.faqs.map((f) => (
                <div key={f.q}>
                  <h3 className="font-bold">{f.q}</h3>
                  <p className="mt-1 text-muted">{f.a}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
      <MarketingFooter brandName={site?.brandName} />
    </div>
  );
}
