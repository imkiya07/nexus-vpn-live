import { Injectable } from '@nestjs/common';
import Stripe from 'stripe';

/** Stripe is only constructed when STRIPE_SECRET_KEY is set. */
@Injectable()
export class StripeService {
  private client: Stripe | null = null;
  get configured() { return !!process.env.STRIPE_SECRET_KEY; }
  get mailgunConfigured() { return !!(process.env.MAILGUN_API_KEY && process.env.MAILGUN_DOMAIN); }

  stripe(): Stripe {
    if (!this.client) this.client = new Stripe(process.env.STRIPE_SECRET_KEY as string);
    return this.client;
  }

  /** Recurring interval mapping: monthly→month/1, yearly→year/1, two_year→year/2 */
  intervalFor(period: string): { interval: 'month' | 'year'; interval_count: number } {
    if (period === 'yearly') return { interval: 'year', interval_count: 1 };
    if (period === 'two_year') return { interval: 'year', interval_count: 2 };
    return { interval: 'month', interval_count: 1 };
  }

  periodEnd(period: string, from = new Date()): Date {
    const d = new Date(from);
    if (period === 'yearly') d.setFullYear(d.getFullYear() + 1);
    else if (period === 'two_year') d.setFullYear(d.getFullYear() + 2);
    else d.setMonth(d.getMonth() + 1);
    return d;
  }
}
