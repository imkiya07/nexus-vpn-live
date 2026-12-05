import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createApp, seedBase, truncate } from './helpers';
import { PrismaService } from '../src/prisma/prisma.service';
import { StripeService } from '../src/stripe-svc/stripe.service';

// (3) Server-side pricing used by the checkout path: StripeService is stubbed
// (no live Stripe call is ever made), and we assert the checkout session is
// created with the PricingService-computed amount and that a PENDING coupon
// redemption is recorded at session creation.
describe('checkout pricing (stubbed Stripe)', () => {
  let app: INestApplication; let prisma: PrismaService; let premium: any;
  const captured: any = {};
  const stub = {
    configured: true, mailgunConfigured: false,
    intervalFor: (p: string) => (p === 'monthly' ? { interval: 'month', interval_count: 1 } : p === 'yearly' ? { interval: 'year', interval_count: 1 } : { interval: 'year', interval_count: 2 }),
    periodEnd: (p: string) => new Date(Date.now() + 86400000),
    stripe: () => ({ checkout: { sessions: { create: async (args: any) => { captured.args = args; return { id: 'cs_stub_1', url: 'https://checkout.stripe.test/cs_stub_1' }; } } } }),
  };

  beforeAll(async () => {
    ({ app, prisma } = await createApp((b) => b.overrideProvider(StripeService).useValue(stub)));
  });
  afterAll(async () => { await app.close(); });
  beforeEach(async () => {
    await truncate(prisma); ({ premium } = await seedBase(prisma));
    await prisma.coupon.create({ data: { code: 'NEXUS60', type: 'percent', value: 60, expiresAt: new Date('2026-12-31T23:59:59Z'), active: true, planIds: [] } });
  });

  it('checkout uses server-computed total 1675 for NEXUS60 yearly + metadata + pending redemption', async () => {
    const s = await request(app.getHttpServer()).post('/api/auth/signup').send({ name: 'C', email: 'c@test.com', password: 'password123' }).expect(201);
    const r = await request(app.getHttpServer()).post('/api/billing/checkout').set('Authorization', `Bearer ${s.body.token}`)
      .send({ planId: premium.id, period: 'yearly', couponCode: 'NEXUS60' }).expect(201);
    expect(r.body.checkoutUrl).toContain('cs_stub_1');
    expect(captured.args.line_items[0].price_data.unit_amount).toBe(1675);
    expect(captured.args.line_items[0].price_data.recurring).toEqual({ interval: 'year', interval_count: 1 });
    expect(captured.args.mode).toBe('subscription');
    expect(captured.args.metadata).toMatchObject({ userId: s.body.user.id, planId: premium.id, period: 'yearly', couponCode: 'NEXUS60' });
    const red = await prisma.couponRedemption.findFirst();
    expect(red.status).toBe('pending'); expect(red.checkoutSessionId).toBe('cs_stub_1');
  });

  it('invalid coupon at checkout → 400', async () => {
    const s = await request(app.getHttpServer()).post('/api/auth/signup').send({ name: 'C', email: 'c2@test.com', password: 'password123' }).expect(201);
    await request(app.getHttpServer()).post('/api/billing/checkout').set('Authorization', `Bearer ${s.body.token}`)
      .send({ planId: premium.id, period: 'yearly', couponCode: 'NOPE' }).expect(400);
  });
});
