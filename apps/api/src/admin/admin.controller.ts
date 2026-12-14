import { Body, Controller, Delete, Get, Param,
  Patch, Post, Put, Query, Req, Res, UseGuards, ForbiddenException, BadRequestException, NotFoundException } from '@nestjs/common';
import { Response } from 'express';
import * as bcrypt from 'bcryptjs';
import { AdminGuard, AdminWriteGuard } from '../common/guards';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from '../auth/auth.service';
import { StripeService } from '../stripe-svc/stripe.service';
import { VpnService } from '../vpn/vpn.service';
import { WireGuardService } from '../wireguard/wireguard.service';
import { LoginDto, SignupDto, GrantPremiumDto } from '../common/dto';

// Auth routes are unguarded (setup/login/state); everything else sits behind
// AdminGuard + AdminWriteGuard (support role = read-only).
@Controller('admin/auth')
export class AdminAuthController {
  constructor(private prisma: PrismaService, private auth: AuthService) {}

  @Get('state')
  async state() { return { setupRequired: (await this.prisma.adminUser.count()) === 0 }; }

  @Post('setup')
  async setup(@Body() d: SignupDto) {
    if ((await this.prisma.adminUser.count()) > 0) throw new ForbiddenException({ code: 'SETUP_CLOSED', message: 'Admin setup already completed' });
    const admin = await this.prisma.adminUser.create({ data: { name: d.name, email: d.email.toLowerCase().trim(), passwordHash: await bcrypt.hash(d.password, 10), role: 'admin' } });
    await this.prisma.auditLog.create({ data: { adminId: admin.id, adminEmail: admin.email, action: 'admin.setup', entity: 'AdminUser', entityId: admin.id } });
    return { token: this.auth.signAdmin(admin), admin: { id: admin.id, name: admin.name, email: admin.email, role: admin.role } };
  }

  @Post('login')
  async login(@Body() d: LoginDto) {
    const admin = await this.prisma.adminUser.findUnique({ where: { email: d.email.toLowerCase().trim() } });
    if (!admin || !(await bcrypt.compare(d.password, admin.passwordHash))) {
      throw new ForbiddenException({ code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' });
    }
    return { token: this.auth.signAdmin(admin), admin: { id: admin.id, name: admin.name, email: admin.email, role: admin.role } };
  }
}

@Controller('admin')
@UseGuards(AdminGuard, AdminWriteGuard)
export class AdminController {
  constructor(private prisma: PrismaService, private stripeSvc: StripeService, private vpn: VpnService, private wireguard: WireGuardService) {}

  private audit(req: any, action: string, entity: string, entityId?: string, details?: any) {
    return this.prisma.auditLog.create({ data: { adminId: req.admin.id, adminEmail: req.admin.email, action, entity, entityId, details: details ?? undefined } });
  }

  @Get('stats')
  async stats() {
    const [users, activeSubscriptions, premiumUsers, invoices, revenue, servers, couponsActive] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.subscription.count({ where: { status: { in: ['active', 'trialing'] } } }),
      this.prisma.subscription.count({ where: { status: { in: ['active', 'trialing'] }, plan: { tier: 'premium' } } }),
      this.prisma.invoice.count(),
      this.prisma.invoice.aggregate({ where: { status: 'paid' }, _sum: { amountCents: true } }),
      this.vpn.allServers(),
      this.prisma.coupon.count({ where: { active: true } }),
    ]);
    return { users, activeSubscriptions, premiumUsers, invoices, revenueCents: revenue._sum.amountCents || 0, serversEnabled: servers.length, couponsActive };
  }

  // ---- Users ----
  @Get('users')
  async users(@Query('page') page = '1', @Query('pageSize') pageSize = '20', @Query('search') search = '') {
    const where: any = search ? { OR: [{ email: { contains: search, mode: 'insensitive' } }, { name: { contains: search, mode: 'insensitive' } }] } : {};
    const [total, rows] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({ where, skip: (Number(page) - 1) * Number(pageSize), take: Number(pageSize), orderBy: { createdAt: 'desc' }, include: { subscriptions: { include: { plan: true }, orderBy: { createdAt: 'desc' }, take: 1 } } }),
    ]);
    return { total, page: Number(page), pageSize: Number(pageSize), users: rows.map((u) => ({ id: u.id, name: u.name, email: u.email, createdAt: u.createdAt, suspendedAt: u.suspendedAt, subscription: u.subscriptions[0] ? { planName: u.subscriptions[0].plan.name, status: u.subscriptions[0].status, period: u.subscriptions[0].period, currentPeriodEnd: u.subscriptions[0].currentPeriodEnd } : null })) };
  }

  @Get('users/:id')
  async user(@Param('id') id: string) {
    const u = await this.prisma.user.findUnique({ where: { id }, include: { subscriptions: { include: { plan: true } }, invoices: true, deviceKeys: true } });
    if (!u) throw new NotFoundException({ code: 'NOT_FOUND', message: 'User not found' });
    return { id: u.id, name: u.name, email: u.email, createdAt: u.createdAt, suspendedAt: u.suspendedAt, subscriptions: u.subscriptions, invoices: u.invoices, deviceKeys: u.deviceKeys.map((k) => ({ id: k.id, label: k.label, fingerprint: k.fingerprint, status: k.status })) };
  }


  @Post('users')
  async createUser(@Req() req: any, @Body() b: any) {
    const email = String(b.email ?? '').trim().toLowerCase();
    const name = String(b.name ?? '').trim();
    const password = String(b.password ?? '');
    if (!name || !email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      throw new BadRequestException({ code: 'VALIDATION_ERROR', message: 'A valid name and email are required.' });
    }
    if (password.length < 8) {
      throw new BadRequestException({ code: 'VALIDATION_ERROR', message: 'Password must be at least 8 characters.' });
    }
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new BadRequestException({ code: 'EMAIL_TAKEN', message: 'A user with this email already exists.' });
    }
    const user = await this.prisma.user.create({ data: { name, email, passwordHash: await bcrypt.hash(password, 10) } });
    if (b.planId) {
      const plan = await this.prisma.plan.findUnique({ where: { id: b.planId } });
      if (plan) {
        const days = Number(b.days ?? 30) || 30;
        const end = new Date();
        end.setDate(end.getDate() + days);
        await this.prisma.subscription.create({ data: { userId: user.id, planId: plan.id, status: 'active', source: 'admin', period: 'monthly', currentPeriodStart: new Date(), currentPeriodEnd: end } });
      }
    }
    await this.audit(req, 'user.create', 'User', user.id, { email });
    return { id: user.id, name: user.name, email: user.email, createdAt: user.createdAt, suspendedAt: null, premium: false, plan: b.planId ?? null };
  }

  @Patch('users/:id/suspend')
  async suspendUser(@Req() req: any, @Param('id') id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    const updated = await this.prisma.user.update({ where: { id }, data: { suspendedAt: new Date() } });
    await this.audit(req, 'user.suspend', 'User', id, { email: user.email });
    return { id: updated.id, suspendedAt: updated.suspendedAt };
  }

  @Patch('users/:id/unsuspend')
  async unsuspendUser(@Req() req: any, @Param('id') id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    const updated = await this.prisma.user.update({ where: { id }, data: { suspendedAt: null } });
    await this.audit(req, 'user.unsuspend', 'User', id, { email: user.email });
    return { id: updated.id, suspendedAt: null };
  }

  @Delete('users/:id')
  async deleteUser(@Req() req: any, @Param('id') id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    await this.prisma.$transaction([
      this.prisma.deviceKey.deleteMany({ where: { userId: id } }),
      this.prisma.subscription.deleteMany({ where: { userId: id } }),
      this.prisma.invoice.deleteMany({ where: { userId: id } }),
      this.prisma.passwordResetToken.deleteMany({ where: { userId: id } }),
      this.prisma.couponRedemption.deleteMany({ where: { userId: id } }),
      this.prisma.user.delete({ where: { id } }),
    ]);
    await this.audit(req, 'user.delete', 'User', id, { email: user.email });
    return { ok: true };
  }

  @Get('users/:id/export')
  async exportUser(@Req() req: any, @Param('id') id: string) {
    const gdpr = await this.prisma.siteSetting.findUnique({ where: { key: 'gdprComplianceMode' } });
    if (gdpr?.value !== true) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'GDPR Compliance Mode is off. Enable it in Settings to export user data.' });
    }
    const user = await this.prisma.user.findUnique({ where: { id }, include: { subscriptions: true, invoices: true, deviceKeys: true, tickets: { include: { messages: true } } } });
    if (!user) throw new NotFoundException('User not found');
    await this.audit(req, 'user.export', 'User', id, { email: user.email });
    const { passwordHash, ...safe }: any = user;
    safe.deviceKeys = (user.deviceKeys as any[]).map((d: any) => {
      const { privateKey, ...rest } = d;
      return rest;
    });
    return { ...safe, exportedAt: new Date().toISOString() };
  }

  @Post('users/:id/grant-premium')
  async grant(@Req() req: any, @Param('id') id: string, @Body() d: GrantPremiumDto) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException({ code: 'NOT_FOUND', message: 'User not found' });
    const plan = await this.prisma.plan.findUnique({ where: { id: d.planId } });
    if (!plan) throw new BadRequestException({ code: 'INVALID_PLAN', message: 'Plan not found' });
    const existing = await this.prisma.subscription.findFirst({ where: { userId: id, source: 'admin', status: 'active' }, orderBy: { createdAt: 'desc' } });
    const base = existing?.currentPeriodEnd && existing.currentPeriodEnd.getTime() > Date.now() ? existing.currentPeriodEnd : new Date();
    const end = new Date(base); end.setDate(end.getDate() + d.days);
    const sub = existing
      ? await this.prisma.subscription.update({ where: { id: existing.id }, data: { planId: plan.id, currentPeriodEnd: end, status: 'active' } })
      : await this.prisma.subscription.create({ data: { userId: id, planId: plan.id, status: 'active', source: 'admin', period: 'monthly', currentPeriodStart: new Date(), currentPeriodEnd: end } });
    await this.audit(req, 'user.grant_premium', 'User', id, { planId: plan.id, days: d.days });
    return sub;
  }

  @Post('users/:id/revoke-premium')
  async revoke(@Req() req: any, @Param('id') id: string) {
    await this.prisma.subscription.updateMany({ where: { userId: id, source: 'admin', status: 'active' }, data: { status: 'canceled' } });
    await this.audit(req, 'user.revoke_premium', 'User', id);
    return { ok: true };
  }

  // ---- Plans ----
  @Get('plans') plans() { return this.prisma.plan.findMany({ orderBy: { createdAt: 'asc' } }); }

  @Post('plans')
  async createPlan(@Req() req: any, @Body() b: any) {
    const plan = await this.prisma.plan.create({ data: { slug: b.slug, name: b.name, tagline: b.tagline ?? null, monthlyPriceCents: b.monthlyPriceCents ?? 0, yearlyPriceCents: b.yearlyPriceCents ?? 0, twoYearPriceCents: b.twoYearPriceCents ?? 0, features: b.features ?? [], highlighted: !!b.highlighted, tier: b.tier || 'free', active: b.active !== false } });
    await this.audit(req, 'plan.create', 'Plan', plan.id, { slug: plan.slug });
    return plan;
  }

  @Put('plans/:id')
  async updatePlan(@Req() req: any, @Param('id') id: string, @Body() b: any) {
    const plan = await this.prisma.plan.update({ where: { id }, data: { slug: b.slug, name: b.name, tagline: b.tagline, monthlyPriceCents: b.monthlyPriceCents, yearlyPriceCents: b.yearlyPriceCents, twoYearPriceCents: b.twoYearPriceCents, features: b.features, highlighted: b.highlighted, tier: b.tier, active: b.active } });
    await this.audit(req, 'plan.update', 'Plan', id);
    return plan;
  }

  @Delete('plans/:id')
  async deletePlan(@Req() req: any, @Param('id') id: string) {
    await this.prisma.plan.update({ where: { id }, data: { active: false } });
    await this.audit(req, 'plan.delete', 'Plan', id);
    return { ok: true };
  }

  // ---- Coupons ----
  @Get('coupons') coupons() { return this.prisma.coupon.findMany({ orderBy: { createdAt: 'desc' } }); }

  @Post('coupons')
  async createCoupon(@Req() req: any, @Body() b: any) {
    const coupon = await this.prisma.coupon.create({ data: { code: String(b.code).toUpperCase(), type: b.type, value: b.value, expiresAt: b.expiresAt ? new Date(b.expiresAt) : null, maxRedemptions: b.maxRedemptions ?? null, planIds: b.planIds ?? [], active: b.active !== false } });
    await this.audit(req, 'coupon.create', 'Coupon', coupon.id, { code: coupon.code });
    return coupon;
  }

  @Put('coupons/:id')
  async updateCoupon(@Req() req: any, @Param('id') id: string, @Body() b: any) {
    const coupon = await this.prisma.coupon.update({ where: { id }, data: { code: b.code ? String(b.code).toUpperCase() : undefined, type: b.type, value: b.value, expiresAt: b.expiresAt ? new Date(b.expiresAt) : undefined, maxRedemptions: b.maxRedemptions, planIds: b.planIds, active: b.active } });
    await this.audit(req, 'coupon.update', 'Coupon', id);
    return coupon;
  }

  @Delete('coupons/:id')
  async deleteCoupon(@Req() req: any, @Param('id') id: string) {
    await this.prisma.coupon.update({ where: { id }, data: { active: false } });
    await this.audit(req, 'coupon.delete', 'Coupon', id);
    return { ok: true };
  }

  // ---- Subscriptions / invoices ----
  @Get('subscriptions')
  subs() { return this.prisma.subscription.findMany({ orderBy: { createdAt: 'desc' }, include: { user: { select: { id: true, name: true, email: true } }, plan: true }, take: 200 }); }

  @Get('invoices')
  invs() { return this.prisma.invoice.findMany({ orderBy: { createdAt: 'desc' }, include: { user: { select: { id: true, name: true, email: true } } }, take: 200 }); }

  // ---- Servers (manual CRUD; feed entries are overridden by a manual server with the same name/host) ----

  @Post('invoices/:id/refund-request')
  async refundRequest(@Req() req: any, @Param('id') id: string) {
    const invoice = await this.prisma.invoice.findUnique({ where: { id } });
    if (!invoice) throw new NotFoundException('Invoice not found');
    if (invoice.status !== 'paid') {
      throw new BadRequestException({ code: 'VALIDATION_ERROR', message: 'Only paid invoices can have a refund requested.' });
    }
    const updated = await this.prisma.invoice.update({ where: { id }, data: { refundRequestedAt: new Date() } });
    await this.audit(req, 'invoice.refund-request', 'Invoice', id, { number: invoice.number });
    return { id: updated.id, refundRequestedAt: updated.refundRequestedAt };
  }

  @Get('servers')
  async servers() {
    const all = await this.vpn.allServers();
    const manual = await this.prisma.manualServer.findMany({ orderBy: { createdAt: 'desc' } });
    const manualNames = new Set(manual.map((m) => m.name));
    return [
      ...manual.map((m) => ({ ...m, source: 'manual' })),
      ...all.filter((s) => s.source === 'feed' && !manualNames.has(s.name)).map((s) => ({ ...this.vpn.pub(s), source: 'feed', enabled: true, ovpnConfig: undefined })),
    ];
  }

  @Post('servers')
  async createServer(@Req() req: any, @Body() b: any) {
    const s = await this.prisma.manualServer.create({ data: { name: b.name, country: b.country, countryCode: b.countryCode || '', city: b.city || '', tier: b.tier || 'free', ovpnConfig: b.ovpnConfig || '', enabled: b.enabled !== false, speedMbps: b.speedMbps, loadPercent: b.loadPercent, sessions: b.sessions, protocol: b.protocol || 'OPENVPN', endpointHost: b.endpointHost || '', endpointPort: b.endpointPort ?? 51820, serverPublicKey: b.serverPublicKey || '', dnsServers: b.dnsServers || '1.1.1.1', mtu: b.mtu ?? 1420, addressRange: b.addressRange || '10.8.0.0/24' } });
    await this.audit(req, 'server.create', 'ManualServer', s.id, { name: s.name, protocol: s.protocol });
    return s;
  }

  @Put('servers/:id')
  async updateServer(@Req() req: any, @Param('id') id: string, @Body() b: any) {
    const s = await this.prisma.manualServer.update({ where: { id }, data: { name: b.name, country: b.country, countryCode: b.countryCode, city: b.city, tier: b.tier, ovpnConfig: b.ovpnConfig, enabled: b.enabled, speedMbps: b.speedMbps, loadPercent: b.loadPercent, sessions: b.sessions, protocol: b.protocol, endpointHost: b.endpointHost, endpointPort: b.endpointPort, serverPublicKey: b.serverPublicKey, dnsServers: b.dnsServers, mtu: b.mtu, addressRange: b.addressRange } });
    await this.audit(req, 'server.update', 'ManualServer', id, { protocol: s.protocol });
    return s;
  }

  @Delete('servers/:id')
  async deleteServer(@Req() req: any, @Param('id') id: string) {
    await this.prisma.manualServer.delete({ where: { id } });
    await this.audit(req, 'server.delete', 'ManualServer', id);
    return { ok: true };
  }

  /**
   * WireGuard peer export for one server: the admin applies this list on
   * the server itself with deploy/wg-apply-peers.sh. Default JSON;
   * ?format=text returns one "<clientPublicKey> <tunnelIp>" line per peer
   * as text/plain, ready to save as the script's input file.
   * Never includes private keys.
   */
  @Get('servers/:id/peers')
  async serverPeers(@Param('id') id: string, @Query('format') format = 'json', @Res() res: Response) {
    const server = await this.prisma.manualServer.findUnique({ where: { id } });
    if (!server) return res.status(404).json({ code: 'NOT_FOUND', message: 'Server not found' });
    const peers = await this.wireguard.peersForServer(id);
    if (format === 'text') {
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      return res.send(peers.map((p) => `${p.clientPublicKey} ${p.tunnelIp}`).join('\n') + (peers.length ? '\n' : ''));
    }
    return res.json({ server: { id: server.id, name: server.name, protocol: server.protocol }, peers });
  }

  // ---- Settings (booleans only for integration state — never secret values) ----
  @Get('settings')
  async settings() {
    const rows = await this.prisma.siteSetting.findMany();
    const out: Record<string, any> = {};
    for (const r of rows) out[r.key] = r.value;
    return { ...out, stripeConfigured: this.stripeSvc.configured, mailgunConfigured: this.stripeSvc.mailgunConfigured };
  }

  @Put('settings')
  async putSettings(@Req() req: any, @Body() b: Record<string, any>) {
    for (const [key, value] of Object.entries(b)) {
      if (key === 'stripeConfigured' || key === 'mailgunConfigured') continue;
      await this.prisma.siteSetting.upsert({ where: { key }, create: { key, value: value as any }, update: { value: value as any } });
    }
    await this.audit(req, 'settings.update', 'SiteSetting', undefined, { keys: Object.keys(b) });
    return this.settings();
  }

  @Get('audit-logs')
  auditLogs() {
    return this.prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 200 })
      .then((rows) => rows.map((r) => ({ id: r.id, adminEmail: r.adminEmail, action: r.action, entity: r.entity, entityId: r.entityId, details: r.details, createdAt: r.createdAt })));
  }
}
