import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Server-side pricing — the SINGLE place totals are computed.
 * Both POST /api/public/coupons/validate and POST /api/billing/checkout call
 * this service; client-supplied prices are never trusted.
 *
 * Rounding rule: all amounts are integer cents. A percent discount is
 * Math.round(listPriceCents * value / 100) (round to nearest cent, halves up).
 * E.g. Premium yearly 4188 with 60% off: discount = round(2512.8) = 2513,
 * total = 4188 - 2513 = 1675. Fixed discounts are capped at the list price,
 * so the total never goes below 0.
 */
@Injectable()
export class PricingService {
  constructor(private prisma: PrismaService) {}

  listPriceCents(plan: any, period: string): number {
    if (period === 'monthly') return plan.monthlyPriceCents;
    if (period === 'yearly') return plan.yearlyPriceCents;
    if (period === 'two_year') return plan.twoYearPriceCents;
    return 0;
  }

  async price(opts: { planId: string; period: string; couponCode?: string }) {
    const plan = await this.prisma.plan.findUnique({ where: { id: opts.planId } });
    if (!plan || !plan.active) return { ok: false as const, reason: 'Plan not found or inactive' };
    const listPriceCents = this.listPriceCents(plan, opts.period);
    if (!opts.couponCode) {
      return { ok: true as const, plan, listPriceCents, discountCents: 0, totalCents: listPriceCents, coupon: null as any };
    }
    const code = opts.couponCode.trim().toUpperCase();
    const coupon = await this.prisma.coupon.findUnique({ where: { code } });
    const invalid = (reason: string) => ({ ok: false as const, plan, listPriceCents, discountCents: 0, totalCents: listPriceCents, coupon: null as any, reason });
    if (!coupon) return invalid('Coupon not found');
    if (!coupon.active) return invalid('Coupon is not active');
    if (coupon.expiresAt && coupon.expiresAt.getTime() < Date.now()) return invalid('Coupon has expired');
    const planIds: string[] = (coupon.planIds as any) || [];
    if (planIds.length > 0 && !planIds.includes(plan.id) && !planIds.includes(plan.slug)) return invalid('Coupon is not eligible for this plan');
    if (coupon.maxRedemptions != null) {
      // Only CONFIRMED redemptions count against maxRedemptions. Pending
      // redemptions are recorded at checkout-session creation and confirmed
      // by the Stripe webhook; abandoned checkouts never consume a use.
      const confirmed = await this.prisma.couponRedemption.count({ where: { couponId: coupon.id, status: 'confirmed' } });
      if (confirmed >= coupon.maxRedemptions) return invalid('Coupon redemption limit reached');
    }
    let discountCents = 0;
    if (coupon.type === 'percent') discountCents = Math.round((listPriceCents * coupon.value) / 100);
    else discountCents = Math.min(coupon.value, listPriceCents);
    discountCents = Math.min(discountCents, listPriceCents);
    const totalCents = Math.max(0, listPriceCents - discountCents);
    return { ok: true as const, plan, listPriceCents, discountCents, totalCents, coupon };
  }
}
