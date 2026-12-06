import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

export async function truncate(prisma: PrismaService) {
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE "WebhookEvent","PasswordResetToken","WireGuardPeer","DeviceKey","AuditLog","CouponRedemption","Invoice","Subscription","Coupon","Plan","ManualServer","SiteSetting","AdminUser","User" RESTART IDENTITY CASCADE`);
}

export async function seedBase(prisma: PrismaService) {
  const features = ['Encrypted connections', 'Global server access', '24/7 support'];
  const free = await prisma.plan.create({ data: { slug: 'free', name: 'Free', monthlyPriceCents: 0, yearlyPriceCents: 0, twoYearPriceCents: 0, features, tier: 'free' } });
  const premium = await prisma.plan.create({ data: { slug: 'premium', name: 'Premium', monthlyPriceCents: 999, yearlyPriceCents: 4188, twoYearPriceCents: 5976, features, highlighted: true, tier: 'premium' } });
  return { free, premium };
}

export async function createApp(overrides?: (b: any) => any): Promise<{ app: INestApplication; prisma: PrismaService }> {
  let builder = Test.createTestingModule({ imports: [AppModule] });
  if (overrides) builder = overrides(builder);
  const mod = await builder.compile();
  const app = mod.createNestApplication({ rawBody: true });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  await app.init();
  const prisma = app.get(PrismaService);
  await truncate(prisma);
  return { app, prisma };
}
