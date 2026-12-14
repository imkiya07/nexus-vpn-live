import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { PrismaService } from './prisma/prisma.service';
import { PricingService } from './pricing/pricing.service';
import { MailerService } from './mailer/mailer.service';
import { VpnService } from './vpn/vpn.service';
import { StripeService } from './stripe-svc/stripe.service';
import { AuthService } from './auth/auth.service';
import { AuthController } from './auth/auth.controller';
import { PublicController } from './public/public.controller';
import { PortalService } from './portal/portal.service';
import { PortalController } from './portal/portal.controller';
import { WireGuardService } from './wireguard/wireguard.service';
import { BillingController } from './billing/billing.controller';
import { WebhooksController } from './webhooks/webhooks.controller';
import { WebhookProcessingService } from './webhooks/webhook-processing.service';
import { AdminAuthController, AdminController } from './admin/admin.controller';
import {
  SupportController,
  AnnouncementController,
  AdminTicketsController,
  AdminAnnouncementsController,
  AdminApiKeysController,
  AdminSecurityController,
  AdminRolesController,
  AdminUsersController,
} from './support/support.controller';

@Module({
  imports: [PrismaModule],
  controllers: [AuthController, PublicController, PortalController, BillingController, WebhooksController, AdminAuthController,
    AdminController,
    SupportController,
    AnnouncementController,
    AdminTicketsController,
    AdminAnnouncementsController,
    AdminApiKeysController,
    AdminSecurityController,
    AdminRolesController,
    AdminUsersController],
  providers: [PricingService, MailerService, VpnService, StripeService, AuthService, PortalService, WebhookProcessingService, WireGuardService],
  exports: [WebhookProcessingService, PricingService],
})
export class AppModule {}
