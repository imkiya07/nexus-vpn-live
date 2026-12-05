"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, formatMoney } from "@/lib/api";
import type { Plan } from "@/lib/types";
import { MarketingNav, MarketingFooter } from "@/components/MarketingChrome";
import { PrimaryButton, Pill } from "@/components/ui";
import { PricingCards } from "@/components/PricingCards";

export default function PricingPage() {
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [paymentsConfigured, setPaymentsConfigured] = useState<boolean | null>(
    null,
  );

  useEffect(() => {
    api.getPlans().then(setPlans).catch(() => setPlans([]));
    api
      .getSite()
      .then((s) => setPaymentsConfigured(s.paymentsConfigured))
      .catch(() => setPaymentsConfigured(null));
  }, []);

  const premium = plans?.find((p) => p.tier === "premium");

  return (
    <div className="min-h-screen bg-page">
      <MarketingNav />
      <main className="mx-auto w-full max-w-7xl px-6 pb-10">
        <section className="py-10 text-center">
          <h1 className="text-[40px] font-bold md:text-[58px]">
            Choose your protection
          </h1>
          <p className="mt-2 text-[18px] text-muted">
            Start free or unlock the full NEXUS experience.
          </p>
          {paymentsConfigured === false && (
            <div className="mx-auto mt-6 max-w-xl">
              <Pill tone="warning">
                Payments are not configured yet — checkout is unavailable
              </Pill>
            </div>
          )}
        </section>

        {plans === null ? (
          <p className="text-center text-muted">Loading plans…</p>
        ) : plans.length === 0 ? (
          <p className="text-center text-muted">
            Pricing is unavailable right now. Please try again shortly.
          </p>
        ) : (
          <PricingCards plans={plans} />
        )}

        {premium && (
          <section className="mx-auto mt-10 max-w-3xl rounded-[14px] bg-card p-6">
            <h2 className="text-[18px] font-bold">
              Premium billing periods
            </h2>
            <p className="mt-1 text-muted">
              Pick a period when you check out — the price is always confirmed
              by the server before you pay.
            </p>
            <div className="mt-5 grid gap-[18px] sm:grid-cols-3">
              <div className="rounded-[14px] bg-page p-4">
                <p className="text-[11px] font-bold uppercase text-muted">Monthly</p>
                <p className="mt-1 text-[25px] font-bold">
                  {formatMoney(premium.monthlyPriceCents)}
                </p>
                <p className="text-muted">per month, billed monthly</p>
              </div>
              <div className="rounded-[14px] bg-page p-4">
                <p className="text-[11px] font-bold uppercase text-muted">Yearly</p>
                <p className="mt-1 text-[25px] font-bold">
                  {formatMoney(premium.yearlyPriceCents)}
                </p>
                <p className="text-muted">per year, billed yearly</p>
              </div>
              <div className="rounded-[14px] bg-page p-4">
                <p className="text-[11px] font-bold uppercase text-muted">2-Year</p>
                <p className="mt-1 text-[25px] font-bold">
                  {formatMoney(premium.twoYearPriceCents)}
                </p>
                <p className="text-muted">total, billed every 2 years</p>
              </div>
            </div>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <PrimaryButton
                href={`/portal/billing?plan=${premium.id}&period=monthly`}
              >
                Get Premium monthly
              </PrimaryButton>
              <PrimaryButton
                href={`/portal/billing?plan=${premium.id}&period=yearly`}
              >
                Get Premium yearly
              </PrimaryButton>
              <PrimaryButton
                href={`/portal/billing?plan=${premium.id}&period=two_year`}
              >
                Get Premium 2-year
              </PrimaryButton>
            </div>
            <p className="mt-4 text-muted">
              Have a coupon? Enter it at checkout — for example the design
              offer code <span className="text-ink">NEXUS60</span>. Discounts
              are calculated on the server. New here?{" "}
              <Link href="/signup" className="text-cyan hover:underline">
                Create a free account
              </Link>{" "}
              first.
            </p>
          </section>
        )}
      </main>
      <MarketingFooter />
    </div>
  );
}
