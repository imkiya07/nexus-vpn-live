import { Body, Controller, Get, Post } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PricingService } from '../pricing/pricing.service';
import { VpnService } from '../vpn/vpn.service';
import { StripeService } from '../stripe-svc/stripe.service';
import { CouponValidateDto } from '../common/dto';

@Controller('public')
export class PublicController {
  constructor(private prisma: PrismaService, private pricing: PricingService, private vpn: VpnService, private stripeSvc: StripeService) {}

  @Get('site')
  async site() {
    const rows = await this.prisma.siteSetting.findMany();
    const s: Record<string, any> = {};
    for (const r of rows) s[r.key] = r.value;
    return {
      brandName: s.brandName ?? 'NEXUS VPN',
      supportEmail: s.supportEmail ?? 'support@nexusvpn.com',
      paymentsConfigured: this.stripeSvc.configured,
      metrics: s.metrics ?? [],
      features: s.features ?? [],
      hero: s.hero ?? { badge: '', title: '', subtitle: '', trustedBy: '' },
      faqs: s.faqs ?? [],
    };
  }

  @Get('plans')
  async plans() {
    const plans = await this.prisma.plan.findMany({ where: { active: true }, orderBy: { createdAt: 'asc' } });
    return plans.map((p) => ({ id: p.id, slug: p.slug, name: p.name, tagline: p.tagline, monthlyPriceCents: p.monthlyPriceCents, yearlyPriceCents: p.yearlyPriceCents, twoYearPriceCents: p.twoYearPriceCents, features: p.features, highlighted: p.highlighted, tier: p.tier }));
  }

  @Get('servers')
  async servers() {
    const all = await this.vpn.allServers();
    return all.map((s) => this.vpn.pub(s)); // no config material
  }

  @Post('coupons/validate')
  async validateCoupon(@Body() d: CouponValidateDto) {
    const r = await this.pricing.price({ planId: d.planId, period: d.period, couponCode: d.code });
    if (!r.ok && !(r as any).coupon && (r as any).reason === 'Plan not found or inactive') {
      return { valid: false, code: d.code.toUpperCase(), planId: d.planId, period: d.period, listPriceCents: 0, discountCents: 0, totalCents: 0, reason: (r as any).reason };
    }
    return {
      valid: r.ok, code: d.code.trim().toUpperCase(), planId: d.planId, period: d.period,
      listPriceCents: (r as any).listPriceCents, discountCents: (r as any).discountCents, totalCents: (r as any).totalCents,
      ...((r as any).reason ? { reason: (r as any).reason } : {}),
    };
  }
}
