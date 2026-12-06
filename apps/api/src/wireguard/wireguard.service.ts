import { Injectable } from '@nestjs/common';
import { DeviceKey, ManualServer, WireGuardPeer } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { decryptSecret, encryptSecret, generateWgKeyPair, nextFreeTunnelIp } from './wireguard.util';

/** Peer shape returned once at device-key creation/rotation (includes the private key). */
export interface WgPeerOnce extends WgPeerPublic {
  clientPrivateKey: string;
}

export interface WgPeerPublic {
  serverId: string;
  serverName: string;
  clientPublicKey: string;
  tunnelIp: string;
}

/**
 * WireGuard peer management.
 *
 * Model: one peer per (device key × WireGuard server). Peers are created
 * eagerly when a device key is created or rotated (for every enabled
 * WireGuard server that exists at that moment) and lazily by the config
 * endpoint when a server was added after the key. Revoking a device key
 * deletes its peers, freeing the tunnel IPs for reuse. The admin applies
 * the peer list on the actual server with deploy/wg-apply-peers.sh
 * (see WIREGUARD.md).
 */
@Injectable()
export class WireGuardService {
  constructor(private prisma: PrismaService) {}

  /** All currently enabled, admin-managed WireGuard servers. */
  async wireguardServers(): Promise<ManualServer[]> {
    return this.prisma.manualServer.findMany({
      where: { enabled: true, protocol: 'WIREGUARD' },
      orderBy: { createdAt: 'asc' },
    });
  }

  /**
   * Find the peer for (device key, server), creating it — fresh keypair +
   * next free tunnel IP — when it does not exist yet. Returns the peer row
   * plus the plaintext private key ONLY when this call created the peer
   * (otherwise the key stays sealed; the config endpoint decrypts it
   * server-side without exposing it in JSON).
   */
  async ensurePeer(
    deviceKey: DeviceKey,
    server: ManualServer,
  ): Promise<{ peer: WireGuardPeer; created: boolean; clientPrivateKey?: string }> {
    const existing = await this.prisma.wireGuardPeer.findUnique({
      where: { deviceKeyId_serverId: { deviceKeyId: deviceKey.id, serverId: server.id } },
    });
    if (existing) return { peer: existing, created: false };

    const { privateKey, publicKey } = generateWgKeyPair();
    // Retry once on the (serverId, tunnelIp) unique constraint: two
    // concurrent creations could pick the same candidate address.
    for (let attempt = 0; attempt < 3; attempt++) {
      const used = await this.prisma.wireGuardPeer.findMany({
        where: { serverId: server.id },
        select: { tunnelIp: true },
      });
      const tunnelIp = nextFreeTunnelIp(server.addressRange, used.map((p) => p.tunnelIp));
      try {
        const peer = await this.prisma.wireGuardPeer.create({
          data: {
            deviceKeyId: deviceKey.id,
            serverId: server.id,
            clientPublicKey: publicKey,
            clientPrivateKeyEncrypted: encryptSecret(privateKey),
            tunnelIp,
          },
        });
        return { peer, created: true, clientPrivateKey: privateKey };
      } catch (e: any) {
        if (e?.code === 'P2002' && attempt < 2) continue; // lost an allocation race — recompute
        throw e;
      }
    }
    throw new Error('Could not allocate a WireGuard peer');
  }

  /**
   * Create peers for a freshly created/rotated device key on every enabled
   * WireGuard server. The returned list carries each peer's private key —
   * the caller includes it in the create/rotate response, where it is
   * shown exactly once (the same pattern as the device-key secret itself).
   */
  async createPeersForDeviceKey(deviceKey: DeviceKey): Promise<WgPeerOnce[]> {
    const servers = await this.wireguardServers();
    const out: WgPeerOnce[] = [];
    for (const server of servers) {
      const { peer, clientPrivateKey } = await this.ensurePeer(deviceKey, server);
      out.push({
        serverId: server.id,
        serverName: server.name,
        clientPublicKey: peer.clientPublicKey,
        tunnelIp: peer.tunnelIp,
        // ensurePeer only returns the plaintext on creation; a peer that
        // somehow already exists for a brand-new key cannot occur, but
        // fall back to decrypting rather than dropping the field.
        clientPrivateKey: clientPrivateKey ?? decryptSecret(peer.clientPrivateKeyEncrypted),
      });
    }
    return out;
  }

  /** Remove all peers of a device key (revoke/rotate), freeing tunnel IPs. */
  async deletePeersForDeviceKey(deviceKeyId: string): Promise<void> {
    await this.prisma.wireGuardPeer.deleteMany({ where: { deviceKeyId } });
  }

  /** Render a ready-to-use wg-quick .conf for the peer's device on `server`. */
  buildConfig(server: ManualServer, peer: WireGuardPeer): string {
    const privateKey = decryptSecret(peer.clientPrivateKeyEncrypted);
    const dns = (server.dnsServers || '1.1.1.1')
      .split(',')
      .map((d) => d.trim())
      .filter(Boolean)
      .join(', ');
    const lines = [
      '[Interface]',
      `PrivateKey = ${privateKey}`,
      `Address = ${peer.tunnelIp}/32`,
      `DNS = ${dns}`,
    ];
    if (server.mtu) lines.push(`MTU = ${server.mtu}`);
    lines.push(
      '',
      '[Peer]',
      `PublicKey = ${server.serverPublicKey}`,
      `Endpoint = ${server.endpointHost}:${server.endpointPort}`,
      'AllowedIPs = 0.0.0.0/0',
      'PersistentKeepalive = 25',
      '',
    );
    return lines.join('\n');
  }

  /** Peer export for the admin panel → deploy/wg-apply-peers.sh input. */
  async peersForServer(serverId: string) {
    const peers = await this.prisma.wireGuardPeer.findMany({
      where: { serverId },
      orderBy: { tunnelIp: 'asc' },
      include: { deviceKey: { include: { user: { select: { email: true } } } } },
    });
    return peers.map((p) => ({
      deviceKeyId: p.deviceKeyId,
      deviceLabel: p.deviceKey.label,
      userEmail: p.deviceKey.user.email,
      clientPublicKey: p.clientPublicKey,
      tunnelIp: p.tunnelIp,
      createdAt: p.createdAt,
    }));
  }
}
