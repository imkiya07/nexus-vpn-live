import { Controller, Delete, Get, Param, Post, Query, Req, Res, UseGuards, Body, NotFoundException } from '@nestjs/common';
import { Response } from 'express';
import * as crypto from 'crypto';
import { CustomerGuard } from '../common/guards';
import { ApiError } from '../common/errors';
import { HttpStatus } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PortalService } from './portal.service';
import { VpnService } from '../vpn/vpn.service';
import { WireGuardService } from '../wireguard/wireguard.service';
import { DeviceKeyDto } from '../common/dto';

@Controller('portal')
@UseGuards(CustomerGuard)
export class PortalController {
  constructor(private prisma: PrismaService, private portal: PortalService, private vpn: VpnService, private wireguard: WireGuardService) {}

  @Get('overview')
  async overview(@Req() req: any) {
    const user = await this.prisma.user.findUnique({ where: { id: req.user.id } });
    const sub = await this.portal.currentSubscription(req.user.id);
    const deviceKeyCount = await this.prisma.deviceKey.count({ where: { userId: req.user.id, status: 'active' } });
    return { user: { id: user.id, name: user.name, email: user.email, createdAt: user.createdAt }, subscription: this.portal.subShape(sub), deviceKeyCount };
  }

  @Get('invoices')
  async invoices(@Req() req: any) {
    const rows = await this.prisma.invoice.findMany({ where: { userId: req.user.id }, orderBy: { createdAt: 'desc' } });
    return rows.map((i) => ({ id: i.id, number: i.number, amountCents: i.amountCents, currency: i.currency, status: i.status, description: i.description, createdAt: i.createdAt, periodStart: i.periodStart, periodEnd: i.periodEnd }));
  }

  @Get('servers')
  async servers(@Req() req: any) {
    const premium = await this.portal.hasPremium(req.user.id);
    const all = await this.vpn.allServers();
    return all.map((s) => ({ ...this.vpn.pub(s), accessible: s.tier === 'free' || premium }));
  }

  @Get('servers/:id/config')
  async config(@Req() req: any, @Param('id') id: string, @Res() res: Response) {
    const server = await this.vpn.findServer(id);
    if (!server) return res.status(404).json({ code: 'NOT_FOUND', message: 'Unknown server' });
    if (server.tier === 'premium' && !(await this.portal.hasPremium(req.user.id))) {
      return res.status(403).json({ code: 'PREMIUM_REQUIRED', message: 'A premium subscription is required for this server.' });
    }
    res.setHeader('Content-Type', 'application/x-openvpn-profile');
    res.setHeader('Content-Disposition', `attachment; filename="${server.name}.ovpn"`);
    return res.send(server.config || '');
  }

  /**
   * WireGuard config download: renders the .conf for the caller's device
   * key on a WireGuard server, creating the peer (keypair + tunnel IP) on
   * first use. Same access rules as the .ovpn download.
   */
  @Get('servers/:id/wireguard-config')
  async wireguardConfig(@Req() req: any, @Param('id') id: string, @Query('deviceKeyId') deviceKeyId: string, @Res() res: Response) {
    const server = await this.prisma.manualServer.findFirst({ where: { id, enabled: true } });
    if (!server || server.protocol !== 'WIREGUARD') {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Unknown WireGuard server' });
    }
    if (server.tier === 'premium' && !(await this.portal.hasPremium(req.user.id))) {
      return res.status(403).json({ code: 'PREMIUM_REQUIRED', message: 'A premium subscription is required for this server.' });
    }
    if (!deviceKeyId) {
      return res.status(400).json({ code: 'DEVICE_KEY_REQUIRED', message: 'Pass ?deviceKeyId=<id> of one of your active device keys.' });
    }
    const deviceKey = await this.prisma.deviceKey.findFirst({ where: { id: deviceKeyId, userId: req.user.id, status: 'active' } });
    if (!deviceKey) return res.status(404).json({ code: 'NOT_FOUND', message: 'Device key not found' });
    const { peer } = await this.wireguard.ensurePeer(deviceKey, server);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${server.name}.conf"`);
    return res.send(this.wireguard.buildConfig(server, peer));
  }

  @Get('device-keys')
  async listKeys(@Req() req: any) {
    const rows = await this.prisma.deviceKey.findMany({ where: { userId: req.user.id }, orderBy: { createdAt: 'desc' } });
    // Secret material is never returned after creation.
    return rows.map((k) => ({ id: k.id, label: k.label, fingerprint: k.fingerprint, status: k.status, createdAt: k.createdAt, lastUsedAt: k.lastUsedAt }));
  }

  private newSecret() {
    const secret = 'nxk_' + crypto.randomBytes(24).toString('hex');
    const fingerprint = crypto.createHash('sha256').update(secret).digest('hex').slice(0, 8).toUpperCase();
    const secretHash = crypto.createHash('sha256').update(secret).digest('hex');
    return { secret, fingerprint, secretHash };
  }

  @Post('device-keys')
  async createKey(@Req() req: any, @Body() d: DeviceKeyDto) {
    const { secret, fingerprint, secretHash } = this.newSecret();
    const key = await this.prisma.deviceKey.create({ data: { userId: req.user.id, label: d.label, secretHash, fingerprint } });
    // WireGuard peers are created eagerly for every enabled WireGuard
    // server; each peer's private key rides along in this response and is
    // shown ONCE, exactly like `secret` (afterwards it exists only inside
    // the .conf the customer downloads for their own device).
    const wireguardPeers = await this.wireguard.createPeersForDeviceKey(key);
    return { id: key.id, label: key.label, fingerprint: key.fingerprint, secret, wireguardPeers };
  }

  @Delete('device-keys/:id')
  async revokeKey(@Req() req: any, @Param('id') id: string) {
    const key = await this.prisma.deviceKey.findFirst({ where: { id, userId: req.user.id } });
    if (!key) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Device key not found' });
    await this.prisma.deviceKey.update({ where: { id }, data: { status: 'revoked' } });
    // Deleting the peers frees their tunnel IPs and is the admin's signal
    // (via the peer export) to remove them from the WireGuard servers.
    await this.wireguard.deletePeersForDeviceKey(id);
    return { ok: true };
  }

  @Post('device-keys/:id/rotate')
  async rotateKey(@Req() req: any, @Param('id') id: string) {
    const key = await this.prisma.deviceKey.findFirst({ where: { id, userId: req.user.id } });
    if (!key) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Device key not found' });
    await this.prisma.deviceKey.update({ where: { id }, data: { status: 'revoked' } });
    await this.wireguard.deletePeersForDeviceKey(id);
    const { secret, fingerprint, secretHash } = this.newSecret();
    const fresh = await this.prisma.deviceKey.create({ data: { userId: req.user.id, label: key.label, secretHash, fingerprint } });
    const wireguardPeers = await this.wireguard.createPeersForDeviceKey(fresh);
    return { id: fresh.id, label: fresh.label, fingerprint: fresh.fingerprint, secret, wireguardPeers };
  }
}
