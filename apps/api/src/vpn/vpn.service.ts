import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface VpnServer {
  id: string; name: string; country: string; countryCode: string; city: string;
  tier: 'free' | 'premium'; speedMbps: number; loadPercent: number; sessions: number;
  source: 'feed' | 'manual'; config?: string; // internal only — never exposed publicly
  protocol: 'OPENVPN' | 'WIREGUARD';
  // WireGuard endpoint material (manual WIREGUARD servers only; the server
  // public key is public by design — no secret material here).
  endpointHost?: string; endpointPort?: number; serverPublicKey?: string;
  dnsServers?: string; mtu?: number; addressRange?: string;
}

const FEED_URL = 'https://www.vpngate.net/api/iphone/';
const CACHE_MS = 30 * 60 * 1000; // 30-minute in-memory cache
const FREE_COUNT = 15; // tier split: sort by speed desc; first 15 = free, rest premium

/**
 * VPN Gate feed service. Fetches the public CSV, caches it for 30 minutes in
 * memory, and on fetch failure serves the last good cache; with no cache it
 * degrades gracefully to manual DB servers only (never crashes).
 */
@Injectable()
export class VpnService {
  private log = new Logger('VpnGate');
  private cache: { at: number; servers: VpnServer[] } | null = null;

  constructor(private prisma: PrismaService) {}

  private parseCsv(text: string): VpnServer[] {
    const lines = text.split(/\r?\n/).filter((l) => l && !l.startsWith('*'));
    const headerIdx = lines.findIndex((l) => l.startsWith('#'));
    if (headerIdx < 0) return [];
    const headers = lines[headerIdx].replace(/^#/, '').split(',');
    const idx = (n: string) => headers.indexOf(n);
    const rows: any[] = [];
    for (const line of lines.slice(headerIdx + 1)) {
      // Config base64 contains no commas, so a naive split is safe here.
      const cols = line.split(',');
      if (cols.length < headers.length - 1) continue;
      const get = (n: string) => cols[idx(n)] ?? '';
      const speed = parseFloat(get('Speed')) || 0;
      rows.push({
        host: get('HostName'), ip: get('IP'), country: get('CountryLong'),
        countryCode: get('CountryShort'), sessions: parseInt(get('NumVpnSessions')) || 0,
        speed, ping: get('Ping'), configB64: get('OpenVPN_ConfigData_Base64'),
      });
    }
    rows.sort((a, b) => b.speed - a.speed); // deterministic tier split below
    return rows.map((r, i) => ({
      id: `feed-${r.host}-${r.ip}`.replace(/[^a-zA-Z0-9-_]/g, '-'),
      name: r.host || r.ip,
      country: r.country, countryCode: r.countryCode, city: '',
      tier: (i < FREE_COUNT ? 'free' : 'premium') as 'free' | 'premium',
      speedMbps: Math.round((r.speed / 1_000_000) * 10) / 10,
      loadPercent: Math.min(95, Math.round(r.sessions / 2)),
      sessions: r.sessions, source: 'feed' as const, protocol: 'OPENVPN' as const, // VPN Gate is OpenVPN-only
      config: r.configB64 ? Buffer.from(r.configB64, 'base64').toString('utf8') : '',
    }));
  }

  async feedServers(): Promise<VpnServer[]> {
    if (this.cache && Date.now() - this.cache.at < CACHE_MS) return this.cache.servers;
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 10000);
      const res = await fetch(FEED_URL, { signal: ctrl.signal });
      clearTimeout(t);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const servers = this.parseCsv(await res.text());
      if (servers.length) this.cache = { at: Date.now(), servers };
      return servers;
    } catch (e: any) {
      this.log.warn(`VPN Gate feed unavailable (${e.message}); serving ${this.cache ? 'last good cache' : 'manual servers only'}`);
      return this.cache?.servers ?? [];
    }
  }

  async allServers(): Promise<VpnServer[]> {
    const [feed, manual] = await Promise.all([
      this.feedServers(),
      this.prisma.manualServer.findMany({ where: { enabled: true } }),
    ]);
    const manualServers: VpnServer[] = manual.map((m) => ({
      id: m.id, name: m.name, country: m.country, countryCode: m.countryCode, city: m.city,
      tier: m.tier, speedMbps: m.speedMbps ?? 0, loadPercent: m.loadPercent ?? 0,
      sessions: m.sessions ?? 0, source: 'manual', config: m.ovpnConfig,
      protocol: m.protocol,
      ...(m.protocol === 'WIREGUARD'
        ? {
            endpointHost: m.endpointHost, endpointPort: m.endpointPort,
            serverPublicKey: m.serverPublicKey, dnsServers: m.dnsServers,
            mtu: m.mtu, addressRange: m.addressRange,
          }
        : {}),
    }));
    // A manual server with the same name/host as a feed entry overrides it.
    const names = new Set(manualServers.map((s) => s.name));
    return [...manualServers, ...feed.filter((s) => !names.has(s.name))];
  }

  async findServer(id: string): Promise<VpnServer | null> {
    const all = await this.allServers();
    return all.find((s) => s.id === id) || null;
  }

  /** Public shape — no config material, no private keys. */
  pub(s: VpnServer) {
    return {
      id: s.id, name: s.name, country: s.country, countryCode: s.countryCode, city: s.city, tier: s.tier,
      speedMbps: s.speedMbps, loadPercent: s.loadPercent, sessions: s.sessions, protocol: s.protocol,
      ...(s.protocol === 'WIREGUARD'
        ? {
            endpointHost: s.endpointHost, endpointPort: s.endpointPort,
            serverPublicKey: s.serverPublicKey, dnsServers: s.dnsServers,
            mtu: s.mtu, addressRange: s.addressRange,
          }
        : {}),
    };
  }
}
