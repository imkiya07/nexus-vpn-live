import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';
import { PrismaService } from './prisma/prisma.service';
import { DEFAULT_PERMISSIONS } from './common/guards';

async function ensureRolePermissions(prisma: PrismaService) {
  for (const [role, modules] of Object.entries(DEFAULT_PERMISSIONS)) {
    for (const [module, level] of Object.entries(modules)) {
      await prisma.rolePermission.upsert({
        where: { role_module: { role: role as any, module } },
        update: {},
        create: { role: role as any, module, level },
      });
    }
  }
}

async function bootstrap() {
  // rawBody: true is required for Stripe webhook signature verification.
  const app = await NestFactory.create(AppModule, { rawBody: true });
  app.setGlobalPrefix('api');
  const allowedOrigins = [process.env.WEB_ORIGIN || 'http://localhost:3000', ...(process.env.ADMIN_ORIGINS ? process.env.ADMIN_ORIGINS.split(',') : [])].map((o) => o.trim()).filter(Boolean);
  app.enableCors({ origin: allowedOrigins, credentials: true });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  const prisma = app.get(PrismaService);
  try {
    await ensureRolePermissions(prisma);
    const autoDelete = await prisma.siteSetting.findUnique({ where: { key: 'autoDataDeletion90d' } });
    if (autoDelete?.value === true) {
      const cutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
      const removed = await prisma.auditLog.deleteMany({ where: { createdAt: { lt: cutoff } } });
      if (removed.count > 0) console.log(`Automatic data deletion: removed ${removed.count} audit log entries older than 90 days.`);
    }
  } catch (e) {
    console.error('Startup maintenance failed (continuing):', e);
  }
  const port = Number(process.env.PORT || 4000);
  await app.listen(port);
  console.log(`Biku VPN API listening on http://localhost:${port}/api`);
}
bootstrap();
