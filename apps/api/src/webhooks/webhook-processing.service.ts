import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { StripeService } from '../stripe-svc/stripe.service';

/**
 * Stripe webhook processing, separated from HTTP signature verification so it
 * can be unit/integration tested with fabricated event objects (no live
 * Stripe keys exist in dev/test).
 *
 * Idempotency: every event id is stored in WebhookEvent (unique). A duplicate
 * event returns { duplicate: true } without re-processing — so one event can
 * never create two invoices.
 * Invoices are insert-only: this service only ever creates invoice rows.
 */
@Injectable()
export class WebhookProcessingService {
  private log = new Logger('Webhooks');
  constructor(private prisma: PrismaService, private stripeSvc: StripeService) {}

  private async nextInvoiceNumber(): Promise<string> {
    const count = await this.prisma.invoice.count();
    return `NX-${new Date().getFullYear()}-${1182 + count + 1}`;
  }

  async processEvent(event: any): Promise<{ duplicate?: boolean; handled?: string }> {
    const existing = await this.prisma.webhookEvent.findUnique({ where: { eventId: event.id } });
    if (existing) return { duplicate: true };
    await this.prisma.webhookEvent.create({ data: { eventId: event.id, type: event.type } });

    const obj = event.data?.object || {};
    switch (event.type) {
      case 'checkout.session.completed': return this.onCheckoutCompleted(obj);
      case 'invoice.paid': return this.onInvoicePaid(obj);
      case 'invoice.payment_failed': {
        const sub = obj.subscription ? await this.prisma.subscription.findFirst({ where: { stripeSubscriptionId: obj.subscription } }) : null;
        if (sub) await this.prisma.subscription.update({ where: { id: sub.id }, data: { status: 'past_due' } });
        return { handled: event.type };
      }
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        const sub = await this.prisma.subscription.findFirst({ where: { stripeSubscriptionId: obj.id } });
        if (sub) {
          const status = event.type.endsWith('deleted') ? 'canceled' : (['active', 'trialing', 'past_due', 'canceled', 'incomplete'].includes(obj.status) ? obj.status : sub.status);
          await this.prisma.subscription.update({ where: { id: sub.id }, data: { status, cancelAtPeriodEnd: !!obj.cancel_at_period_end, currentPeriodEnd: obj.current_period_end ? new Date(obj.current_period_end * 1000) : sub.currentPeriodEnd } });
        }
        return { handled: event.type };
      }
      default:
        this.log.log(`Ignoring unhandled Stripe event ${event.type}`);
        return { handled: 'ignored' };
    }
  }

  private async onCheckoutCompleted(session: any) {
    const meta = session.metadata || {};
    const { userId, planId, period, couponCode } = meta;
    if (!userId || !planId) return { handled: 'checkout.session.completed (no metadata)' };
    const plan = await this.prisma.plan.findUnique({ where: { id: planId } });
    if (!plan) return { handled: 'checkout.session.completed (plan gone)' };
    const now = new Date();
    const periodEnd = this.stripeSvc.periodEnd(period || 'monthly', now);
    let sub = await this.prisma.subscription.findFirst({ where: { userId, source: 'stripe' }, orderBy: { createdAt: 'desc' } });
    const data = {
      userId, planId, status: 'active' as const, source: 'stripe' as const, period: period || 'monthly',
      currentPeriodStart: now, currentPeriodEnd: periodEnd, cancelAtPeriodEnd: false,
      stripeCustomerId: session.customer || null, stripeSubscriptionId: session.subscription || null,
    };
    sub = sub ? await this.prisma.subscription.update({ where: { id: sub.id }, data }) : await this.prisma.subscription.create({ data });
    // Confirm the pending coupon redemption recorded at session creation.
    if (couponCode) {
      const coupon = await this.prisma.coupon.findUnique({ where: { code: String(couponCode).toUpperCase() } });
      if (coupon) {
        const pending = await this.prisma.couponRedemption.findFirst({ where: { couponId: coupon.id, userId, status: 'pending' }, orderBy: { createdAt: 'desc' } });
        if (pending) await this.prisma.couponRedemption.update({ where: { id: pending.id }, data: { status: 'confirmed', confirmedAt: new Date(), checkoutSessionId: session.id } });
        else await this.prisma.couponRedemption.create({ data: { couponId: coupon.id, userId, status: 'confirmed', confirmedAt: new Date(), checkoutSessionId: session.id } });
      }
    }
    await this.prisma.invoice.create({
      data: {
        number: await this.nextInvoiceNumber(), userId, subscriptionId: sub.id,
        amountCents: session.amount_total ?? 0, currency: session.currency || 'usd', status: 'paid',
        description: `NEXUS VPN — ${plan.name} (${period || 'monthly'})`, periodStart: now, periodEnd,
        stripeSessionId: session.id,
      },
    });
    return { handled: 'checkout.session.completed' };
  }

  private async onInvoicePaid(inv: any) {
    const sub = inv.subscription ? await this.prisma.subscription.findFirst({ where: { stripeSubscriptionId: inv.subscription }, include: { plan: true } }) : null;
    if (!sub) return { handled: 'invoice.paid (unknown subscription)' };
    const line = inv.lines?.data?.[0];
    const periodStart = line?.period?.start ? new Date(line.period.start * 1000) : new Date();
    const periodEnd = line?.period?.end ? new Date(line.period.end * 1000) : this.stripeSvc.periodEnd(sub.period);
    await this.prisma.subscription.update({ where: { id: sub.id }, data: { status: 'active', currentPeriodStart: periodStart, currentPeriodEnd: periodEnd } });
    await this.prisma.invoice.create({
      data: {
        number: await this.nextInvoiceNumber(), userId: sub.userId, subscriptionId: sub.id,
        amountCents: inv.amount_paid ?? 0, currency: inv.currency || 'usd', status: 'paid',
        description: `NEXUS VPN — ${sub.plan.name} (${sub.period}) renewal`, periodStart, periodEnd,
        stripeInvoiceId: inv.id,
      },
    });
    return { handled: 'invoice.paid' };
  }
}
