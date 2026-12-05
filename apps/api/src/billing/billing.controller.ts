import { Body, Controller, Get, Post, Req, UseGuards, BadRequestException } from '@nestjs/common';
import { CustomerGuard } from '../common/guards';
import { paymentsNotConfigured } from '../common/errors';
import { PrismaService } from '../prisma/prisma.service';
import { PricingService } from '../pricing/pricing.service';
import { StripeService } from '../stripe-svc/stripe.service';
import { PortalService } from '../portal/portal.service';
import { CheckoutDto, ChangePlanDto, CancelDto } from '../common/dto';

@Controller('billing')
@UseGuards(CustomerGuard)
export class BillingController {
  constructor(private prisma: PrismaService, private pricing: PricingService, private stripeSvc: StripeService, private portal: PortalService) {}

  @Get('subscription')
  async subscription(@Req() req: any) {
    const sub = await this.portal.currentSubscription(req.user.id);
    return this.portal.subShape(sub); // Stripe ids are never exposed to the client
  }

  @Post('checkout')
  async checkout(@Req() req: any, @Body() d: CheckoutDto) {
    if (!this.stripeSvc.configured) throw paymentsNotConfigured();
    // Server-side pricing: checkout uses the same PricingService as coupon validate.
    const priced = await this.pricing.price({ planId: d.planId, period: d.period, couponCode: d.couponCode });
    if (!(priced as any).ok && d.couponCode) throw new BadRequestException({ code: 'INVALID_COUPON', message: (priced as any).reason || 'Invalid coupon' });
    if (!(priced as any).ok) throw new BadRequestException({ code: 'INVALID_PLAN', message: (priced as any).reason || 'Invalid plan' });
    const p: any = priced;
    const stripe = this.stripeSvc.stripe();
    const origin = process.env.WEB_ORIGIN || 'http://localhost:3000';
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      line_items: [{
        quantity: 1,
        price_data: {
          currency: 'usd',
          unit_amount: p.totalCents,
          recurring: this.stripeSvc.intervalFor(d.period),
          product_data: { name: `NEXUS VPN — ${p.plan.name} (${d.period})` },
        },
      }],
      success_url: `${origin}/portal?checkout=success`,
      cancel_url: `${origin}/pricing?checkout=cancelled`,
      metadata: { userId: req.user.id, planId: d.planId, period: d.period, couponCode: d.couponCode || '' },
      subscription_data: { metadata: { userId: req.user.id, planId: d.planId, period: d.period, couponCode: d.couponCode || '' } },
    });
    // Record the coupon redemption as PENDING at checkout-session creation.
    // It is confirmed by the Stripe webhook on completion; only confirmed
    // redemptions count against the coupon's maxRedemptions.
    if (p.coupon) {
      await this.prisma.couponRedemption.create({ data: { couponId: p.coupon.id, userId: req.user.id, status: 'pending', checkoutSessionId: session.id } });
    }
    return { checkoutUrl: session.url };
  }

  @Post('change-plan')
  async changePlan(@Req() req: any, @Body() d: ChangePlanDto) {
    const sub = await this.portal.currentSubscription(req.user.id);
    const plan = await this.prisma.plan.findUnique({ where: { id: d.planId } });
    if (!plan) throw new BadRequestException({ code: 'INVALID_PLAN', message: 'Plan not found' });
    if (sub && sub.source === 'admin') {
      // Manual/admin-granted premium: adjust the local record instead of Stripe.
      await this.prisma.subscription.update({ where: { id: sub.id }, data: { planId: plan.id, period: d.period, currentPeriodEnd: this.stripeSvc.periodEnd(d.period) } });
      return { ok: true };
    }
    if (!this.stripeSvc.configured) throw paymentsNotConfigured();
    if (sub?.stripeSubscriptionId) {
      const stripe = this.stripeSvc.stripe();
      const stripeSub = await stripe.subscriptions.retrieve(sub.stripeSubscriptionId);
      const priced = await this.pricing.price({ planId: d.planId, period: d.period });
      await stripe.subscriptions.update(sub.stripeSubscriptionId, {
        items: [{ id: stripeSub.items.data[0].id, price_data: { currency: 'usd', unit_amount: (priced as any).totalCents, recurring: this.stripeSvc.intervalFor(d.period), product_data: { name: `NEXUS VPN — ${plan.name} (${d.period})` } } as any }],
        proration_behavior: 'create_prorations',
      } as any);
      await this.prisma.subscription.update({ where: { id: sub.id }, data: { planId: plan.id, period: d.period } });
    }
    return { ok: true };
  }

  @Post('cancel')
  async cancel(@Req() req: any, @Body() d: CancelDto) {
    const sub = await this.portal.currentSubscription(req.user.id);
    if (!sub) return { ok: true };
    if (sub.stripeSubscriptionId && this.stripeSvc.configured) {
      const stripe = this.stripeSvc.stripe();
      if (d.atPeriodEnd) await stripe.subscriptions.update(sub.stripeSubscriptionId, { cancel_at_period_end: true });
      else await stripe.subscriptions.cancel(sub.stripeSubscriptionId);
    }
    await this.prisma.subscription.update({
      where: { id: sub.id },
      data: d.atPeriodEnd ? { cancelAtPeriodEnd: true } : { status: 'canceled', cancelAtPeriodEnd: false },
    });
    return { ok: true };
  }
}
