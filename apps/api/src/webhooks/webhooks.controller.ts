import { Controller, Post, Req, Res, Headers } from '@nestjs/common';
import { Request, Response } from 'express';
import { paymentsNotConfigured } from '../common/errors';
import { StripeService } from '../stripe-svc/stripe.service';
import { WebhookProcessingService } from './webhook-processing.service';

@Controller('webhooks')
export class WebhooksController {
  constructor(private stripeSvc: StripeService, private processing: WebhookProcessingService) {}

  @Post('stripe')
  async stripe(@Req() req: Request, @Res() res: Response, @Headers('stripe-signature') sig: string) {
    if (!this.stripeSvc.configured || !process.env.STRIPE_WEBHOOK_SECRET) throw paymentsNotConfigured();
    let event: any;
    try {
      // Raw-body signature verification (app is created with rawBody: true).
      event = this.stripeSvc.stripe().webhooks.constructEvent((req as any).rawBody, sig, process.env.STRIPE_WEBHOOK_SECRET);
    } catch {
      return res.status(400).json({ code: 'INVALID_SIGNATURE', message: 'Webhook signature verification failed' });
    }
    await this.processing.processEvent(event);
    return res.status(200).json({ received: true });
  }
}
