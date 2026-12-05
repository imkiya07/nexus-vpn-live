"use client";

import Link from "next/link";
import type { Plan } from "@/lib/types";
import { formatMoney } from "@/lib/api";

export interface PricingCardModel {
  key: string;
  name: string;
  priceLabel: string;
  billingLabel: string;
  features: string[];
  highlighted: boolean;
  buttonLabel: string;
  planId: string;
  period: "monthly" | "yearly" | "two_year";
  tier: "free" | "premium";
}

/**
 * The design renders three cards: Free, Premium billed yearly (highlighted),
 * and Premium on the 2-year period. Prices come from the API plan records.
 */
export function buildPricingCards(plans: Plan[]): PricingCardModel[] {
  const cards: PricingCardModel[] = [];
  const free = plans.find((p) => p.tier === "free");
  const premium = plans.find((p) => p.tier === "premium");
  if (free) {
    cards.push({
      key: "free",
      name: free.name,
      priceLabel: formatMoney(0),
      billingLabel: "forever",
      features: free.features,
      highlighted: false,
      buttonLabel: "Choose plan",
      planId: free.id,
      period: "yearly",
      tier: "free",
    });
  }
  if (premium) {
    const perMonthYearly =
      premium.yearlyPriceCents > 0
        ? Math.round(premium.yearlyPriceCents / 12)
        : 0;
    cards.push({
      key: "premium-yearly",
      name: premium.name,
      priceLabel: formatMoney(perMonthYearly),
      billingLabel: "/ month · billed yearly",
      features: premium.features,
      highlighted: true,
      buttonLabel: "Get Premium",
      planId: premium.id,
      period: "yearly",
      tier: "premium",
    });
    const perMonthTwoYear =
      premium.twoYearPriceCents > 0
        ? Math.round(premium.twoYearPriceCents / 24)
        : 0;
    cards.push({
      key: "premium-two-year",
      name: "2-Year",
      priceLabel: formatMoney(perMonthTwoYear),
      billingLabel: "/ month · billed every 2 years",
      features: premium.features,
      highlighted: false,
      buttonLabel: "Choose plan",
      planId: premium.id,
      period: "two_year",
      tier: "premium",
    });
  }
  return cards;
}

export function PricingCards({ plans }: { plans: Plan[] }) {
  const cards = buildPricingCards(plans);
  if (cards.length === 0) return null;
  return (
    <div className="grid gap-[18px] md:grid-cols-3">
      {cards.map((card) => (
        <div
          key={card.key}
          className={`${card.highlighted ? "bg-elevated" : "bg-card"} flex flex-col rounded-[14px] p-6`}
        >
          <h3 className="text-[18px] font-bold">{card.name}</h3>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-[30px] font-bold leading-none">
              {card.priceLabel}
            </span>
            <span className="text-muted">{card.billingLabel}</span>
          </div>
          <ul className="mt-5 flex flex-1 flex-col gap-2">
            {card.features.map((f) => (
              <li key={f} className="text-muted">
                <span className="text-success">✓</span> {f}
              </li>
            ))}
          </ul>
          <Link
            href={`/portal/billing?plan=${card.planId}&period=${card.period}`}
            className={`mt-6 inline-flex h-10 items-center justify-center rounded-[14px] px-4 text-[13px] font-bold text-ink ${
              card.highlighted ? "bg-primary" : "bg-secondary-btn"
            }`}
          >
            {card.buttonLabel}
          </Link>
        </div>
      ))}
    </div>
  );
}
