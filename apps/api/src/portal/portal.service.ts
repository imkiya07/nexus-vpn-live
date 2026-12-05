import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PortalService {
  constructor(private prisma: PrismaService) {}

  /** The user's current subscription: latest non-'none' record. */
  async currentSubscription(userId: string) {
    const sub = await this.prisma.subscription.findFirst({
      where: { userId, status: { in: ['active', 'trialing', 'past_due'] } },
      orderBy: { createdAt: 'desc' }, include: { plan: true },
    });
    return sub;
  }

  async hasPremium(userId: string): Promise<boolean> {
    const sub = await this.currentSubscription(userId);
    return !!sub && sub.plan.tier === 'premium' && (!sub.currentPeriodEnd || sub.currentPeriodEnd.getTime() > Date.now());
  }

  subShape(sub: any) {
    if (!sub) return null;
    return { planName: sub.plan.name, planSlug: sub.plan.slug, tier: sub.plan.tier, status: sub.status, period: sub.period, currentPeriodEnd: sub.currentPeriodEnd, cancelAtPeriodEnd: sub.cancelAtPeriodEnd };
  }
}
