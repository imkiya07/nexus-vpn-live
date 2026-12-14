import { PrismaClient } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';

const prisma = new PrismaClient();

async function main() {
  // Seed values come from design-seed.json (extracted from the Figma design).
  const seedPath = [path.join(__dirname, '../../design-seed.json'), path.join(__dirname, '../../../design-seed.json'), path.join(process.cwd(), '../../design-seed.json')].find((p) => fs.existsSync(p));
  const seed = seedPath ? JSON.parse(fs.readFileSync(seedPath, 'utf8')) : {};
  const mc = seed.marketingCopy || {};
  const features = ['Encrypted connections', 'Global server access', '24/7 support'];

  const free = await prisma.plan.upsert({
    where: { slug: 'free' },
    create: { slug: 'free', name: 'Free', monthlyPriceCents: 0, yearlyPriceCents: 0, twoYearPriceCents: 0, features, highlighted: false, tier: 'free', active: true },
    update: { name: 'Free', monthlyPriceCents: 0, yearlyPriceCents: 0, twoYearPriceCents: 0, features, highlighted: false, tier: 'free', active: true },
  });
  const premium = await prisma.plan.upsert({
    where: { slug: 'premium' },
    create: { slug: 'premium', name: 'Premium', monthlyPriceCents: 999, yearlyPriceCents: 4188, twoYearPriceCents: 5976, features, highlighted: true, tier: 'premium', active: true },
    update: { name: 'Premium', monthlyPriceCents: 999, yearlyPriceCents: 4188, twoYearPriceCents: 5976, features, highlighted: true, tier: 'premium', active: true },
  });
  console.log(`Seeded plans: ${free.slug}, ${premium.slug}`);

  await prisma.coupon.upsert({
    where: { code: 'NEXUS60' },
    create: { code: 'NEXUS60', type: 'percent', value: 60, expiresAt: new Date('2026-12-31T23:59:59.000Z'), maxRedemptions: null, planIds: [], active: true },
    update: { type: 'percent', value: 60, expiresAt: new Date('2026-12-31T23:59:59.000Z'), active: true },
  });
  await prisma.coupon.upsert({
    where: { code: 'WELCOME15' },
    create: { code: 'WELCOME15', type: 'fixed', value: 1500, expiresAt: null, maxRedemptions: 500, planIds: [], active: true },
    update: { type: 'fixed', value: 1500, maxRedemptions: 500, active: true },
  });
  console.log('Seeded coupons: NEXUS60, WELCOME15');

  const settings: Record<string, any> = {
    brandName: seed.brand?.name || 'Biku VPN',
    // The design has no support email; this is an editable default setting.
    supportEmail: 'support@nexusvpn.com',
    metrics: mc.metrics || [],
    features: mc.features || [],
    hero: {
      badge: mc.badge || 'NEXT-GEN PRIVACY · 30-DAY GUARANTEE',
      title: mc.heroTitle || 'Your privacy. Without borders.',
      subtitle: mc.heroSubtitle || '',
      trustedBy: mc.trustedBy || '',
    },
    faqs: seed.faqs || [],
    gdprComplianceMode: false,
    autoDataDeletion90d: false,
  };
  for (const [key, value] of Object.entries(settings)) {
    await prisma.siteSetting.upsert({ where: { key }, create: { key, value }, update: key === 'gdprComplianceMode' || key === 'autoDataDeletion90d' ? {} : { value } });
  }

  // Role permissions: seed the documented defaults without overwriting
  // any level an admin has already customised (update: {}).
  const DEFAULT_PERMISSIONS: Record<string, Record<string, string>> = {
    admin: { users: 'write', servers: 'write', payments: 'write', security: 'write', settings: 'write' },
    support: { users: 'read', servers: 'read', payments: 'none', security: 'none', settings: 'none' },
    finance: { users: 'read', servers: 'none', payments: 'write', security: 'none', settings: 'none' },
    server_manager: { users: 'read', servers: 'write', payments: 'none', security: 'none', settings: 'none' },
    analyst: { users: 'read', servers: 'read', payments: 'read', security: 'read', settings: 'read' },
  };
  for (const [role, modules] of Object.entries(DEFAULT_PERMISSIONS)) {
    for (const [module, level] of Object.entries(modules)) {
      await prisma.rolePermission.upsert({
        where: { role_module: { role: role as any, module } },
        update: {},
        create: { role: role as any, module, level },
      });
    }
  }
  console.log('Seeded role permissions.');
  console.log('Seeded site settings. No fake servers, no fake users.');
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
