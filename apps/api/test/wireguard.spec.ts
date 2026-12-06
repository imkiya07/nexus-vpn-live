import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as jwt from 'jsonwebtoken';
import { createApp, seedBase, truncate } from './helpers';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  generateWgKeyPair,
  wgPublicKeyFromPrivate,
  encryptSecret,
  decryptSecret,
  nextFreeTunnelIp,
} from '../src/wireguard/wireguard.util';

const SERVER_PUB = 'SERVERPUBKEY0123456789abcdefghijklmnopqrstu='; // 44-char stand-in for a real server public key

describe('WireGuard support', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let premium: any;

  beforeAll(async () => {
    ({ app, prisma } = await createApp());
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(async () => {
    await truncate(prisma);
    ({ premium } = await seedBase(prisma));
  });

  const http = () => request(app.getHttpServer());
  const adminToken = () =>
    jwt.sign({ sub: 'admin-1', email: 'admin@test.com', role: 'admin', kind: 'admin' }, process.env.ADMIN_JWT_SECRET || '', { expiresIn: '1h' });

  async function signup(email = 'a@test.com') {
    const s = await http().post('/api/auth/signup').send({ name: 'A User', email, password: 'password123' }).expect(201);
    return { token: s.body.token as string, userId: s.body.user.id as string };
  }

  async function createWgServer(overrides: Record<string, any> = {}) {
    const r = await http()
      .post('/api/admin/servers')
      .set('Authorization', `Bearer ${adminToken()}`)
      .send({
        name: 'WG-DE-001',
        country: 'Germany',
        countryCode: 'DE',
        city: 'Frankfurt',
        tier: 'free',
        protocol: 'WIREGUARD',
        endpointHost: '203.0.113.10',
        endpointPort: 51820,
        serverPublicKey: SERVER_PUB,
        dnsServers: '1.1.1.1, 9.9.9.9',
        mtu: 1420,
        addressRange: '10.8.0.0/24',
        ...overrides,
      })
      .expect(201);
    return r.body;
  }

  async function createKey(token: string, label = 'Phone') {
    const r = await http().post('/api/portal/device-keys').set('Authorization', `Bearer ${token}`).send({ label }).expect(201);
    return r.body;
  }

  describe('crypto + allocation primitives', () => {
    it('derives the RFC 7748 §6.1 public key from Alice’s private key', () => {
      // Alice's X25519 keypair from RFC 7748 — WireGuard keys are raw
      // Curve25519 keys, so wgPublicKeyFromPrivate must reproduce it.
      const alicePriv = Buffer.from('77076d0a7318a57d3c16c17251b26645df4c2f87ebc0992ab177fba51db92c2a', 'hex').toString('base64');
      const alicePub = Buffer.from('8520f0098930a754748b7ddcb43ef75a0dbf3a0d26381af4eba4a98eaa9b4e6a', 'hex').toString('base64');
      expect(wgPublicKeyFromPrivate(alicePriv)).toBe(alicePub);
    });

    it('generated keypairs are 44-char base64 and self-consistent', () => {
      const kp = generateWgKeyPair();
      expect(kp.privateKey).toHaveLength(44);
      expect(kp.publicKey).toHaveLength(44);
      expect(wgPublicKeyFromPrivate(kp.privateKey)).toBe(kp.publicKey);
      expect(generateWgKeyPair().privateKey).not.toBe(kp.privateKey);
    });

    it('secret encryption round-trips and detects tampering', () => {
      const enc = encryptSecret('some-wireguard-private-key');
      expect(enc).not.toContain('some-wireguard-private-key');
      expect(decryptSecret(enc)).toBe('some-wireguard-private-key');
      const tampered = enc.slice(0, -4) + 'AAAA';
      expect(() => decryptSecret(tampered)).toThrow();
    });

    it('allocates tunnel IPs from .2 upward, skipping used ones, and detects exhaustion', () => {
      expect(nextFreeTunnelIp('10.8.0.0/24', [])).toBe('10.8.0.2');
      expect(nextFreeTunnelIp('10.8.0.0/24', ['10.8.0.2'])).toBe('10.8.0.3');
      expect(nextFreeTunnelIp('10.8.0.0/24', ['10.8.0.2', '10.8.0.4'])).toBe('10.8.0.3');
      // /30 has exactly one peer slot (.2; .1 is the server, .3 broadcast).
      expect(nextFreeTunnelIp('10.9.0.0/30', [])).toBe('10.9.0.2');
      expect(() => nextFreeTunnelIp('10.9.0.0/30', ['10.9.0.2'])).toThrow(/exhausted/);
    });
  });

  describe('server model + exposure', () => {
    it('admin can create a WireGuard server; portal + public lists expose protocol and WG fields', async () => {
      const server = await createWgServer();
      expect(server.protocol).toBe('WIREGUARD');
      expect(server.endpointPort).toBe(51820);
      expect(server.addressRange).toBe('10.8.0.0/24');

      const { token } = await signup();
      const portal = await http().get('/api/portal/servers').set('Authorization', `Bearer ${token}`).expect(200);
      const listed = portal.body.find((s: any) => s.id === server.id);
      expect(listed).toMatchObject({
        protocol: 'WIREGUARD',
        endpointHost: '203.0.113.10',
        endpointPort: 51820,
        serverPublicKey: SERVER_PUB,
        dnsServers: '1.1.1.1, 9.9.9.9',
        mtu: 1420,
        addressRange: '10.8.0.0/24',
        accessible: true,
      });

      const pub = await http().get('/api/public/servers').expect(200);
      expect(pub.body.find((s: any) => s.id === server.id)?.protocol).toBe('WIREGUARD');
    });

    it('admin update accepts WireGuard field changes', async () => {
      const server = await createWgServer();
      const r = await http()
        .put(`/api/admin/servers/${server.id}`)
        .set('Authorization', `Bearer ${adminToken()}`)
        .send({ endpointHost: '198.51.100.7', endpointPort: 51821, addressRange: '10.20.0.0/24' })
        .expect(200);
      expect(r.body.endpointHost).toBe('198.51.100.7');
      expect(r.body.endpointPort).toBe(51821);
      expect(r.body.addressRange).toBe('10.20.0.0/24');
    });
  });

  describe('peer lifecycle', () => {
    it('creating a device key creates a peer per WireGuard server; private key shown once, stored encrypted', async () => {
      const server = await createWgServer();
      const { token } = await signup();
      const key = await createKey(token);

      expect(key.wireguardPeers).toHaveLength(1);
      const peer = key.wireguardPeers[0];
      expect(peer.serverId).toBe(server.id);
      expect(peer.tunnelIp).toBe('10.8.0.2');
      expect(peer.clientPrivateKey).toHaveLength(44);
      expect(wgPublicKeyFromPrivate(peer.clientPrivateKey)).toBe(peer.clientPublicKey);

      const row = await prisma.wireGuardPeer.findFirst({ where: { deviceKeyId: key.id } });
      expect(row).toBeTruthy();
      expect(row!.clientPrivateKeyEncrypted).not.toContain(peer.clientPrivateKey);
      expect(row!.tunnelIp).toBe('10.8.0.2');

      // Key listing never returns WireGuard private material afterwards.
      const list = await http().get('/api/portal/device-keys').set('Authorization', `Bearer ${token}`).expect(200);
      expect(JSON.stringify(list.body)).not.toContain(peer.clientPrivateKey);
    });

    it('allocates unique sequential IPs across customers', async () => {
      await createWgServer();
      const a = await signup('a@test.com');
      const b = await signup('b@test.com');
      const ka = await createKey(a.token);
      const kb = await createKey(b.token);
      const kc = await createKey(a.token, 'Laptop');
      const ips = [ka, kb, kc].map((k) => k.wireguardPeers[0].tunnelIp);
      expect(ips).toEqual(['10.8.0.2', '10.8.0.3', '10.8.0.4']);
      expect(new Set(ips).size).toBe(3);
      expect(await prisma.wireGuardPeer.count()).toBe(3);
    });

    it('with no WireGuard servers, key creation returns an empty peer list', async () => {
      const { token } = await signup();
      const key = await createKey(token);
      expect(key.wireguardPeers).toEqual([]);
    });

    it('rotate replaces peers (old deleted, new issued); revoke deletes peers and frees the IP', async () => {
      await createWgServer();
      const { token } = await signup();
      const key = await createKey(token);

      const rotated = await http().post(`/api/portal/device-keys/${key.id}/rotate`).set('Authorization', `Bearer ${token}`).expect(201);
      expect(rotated.body.wireguardPeers).toHaveLength(1);
      expect(await prisma.wireGuardPeer.count({ where: { deviceKeyId: key.id } })).toBe(0);
      expect(await prisma.wireGuardPeer.count({ where: { deviceKeyId: rotated.body.id } })).toBe(1);

      await http().delete(`/api/portal/device-keys/${rotated.body.id}`).set('Authorization', `Bearer ${token}`).expect(200);
      expect(await prisma.wireGuardPeer.count()).toBe(0);

      // The freed address is handed out again to the next key.
      const fresh = await createKey(token, 'New phone');
      expect(fresh.wireguardPeers[0].tunnelIp).toBe('10.8.0.2');
    });
  });

  describe('GET /portal/servers/:id/wireguard-config', () => {
    it('returns a complete, correct .conf for the owner’s device key', async () => {
      const server = await createWgServer();
      const { token } = await signup();
      const key = await createKey(token);
      const peerOnce = key.wireguardPeers[0];

      const r = await http()
        .get(`/api/portal/servers/${server.id}/wireguard-config?deviceKeyId=${key.id}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(r.headers['content-disposition']).toContain('.conf');
      const conf = r.text;
      expect(conf).toContain('[Interface]');
      expect(conf).toContain(`PrivateKey = ${peerOnce.clientPrivateKey}`);
      expect(conf).toContain('Address = 10.8.0.2/32');
      expect(conf).toContain('DNS = 1.1.1.1, 9.9.9.9');
      expect(conf).toContain('MTU = 1420');
      expect(conf).toContain('[Peer]');
      expect(conf).toContain(`PublicKey = ${SERVER_PUB}`);
      expect(conf).toContain('Endpoint = 203.0.113.10:51820');
      expect(conf).toContain('AllowedIPs = 0.0.0.0/0');
      expect(conf).toContain('PersistentKeepalive = 25');
    });

    it('lazily creates a peer when the server was added after the device key', async () => {
      const { token } = await signup();
      const key = await createKey(token);
      expect(key.wireguardPeers).toEqual([]);
      const server = await createWgServer();

      const r = await http()
        .get(`/api/portal/servers/${server.id}/wireguard-config?deviceKeyId=${key.id}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(r.text).toContain('Address = 10.8.0.2/32');
      expect(await prisma.wireGuardPeer.count({ where: { deviceKeyId: key.id, serverId: server.id } })).toBe(1);
    });

    it('free plan cannot fetch a premium WireGuard config (403); granted premium can', async () => {
      const server = await createWgServer({ name: 'WG-PREM-001', tier: 'premium', addressRange: '10.30.0.0/24' });
      const { token, userId } = await signup();
      const key = await createKey(token);

      const denied = await http()
        .get(`/api/portal/servers/${server.id}/wireguard-config?deviceKeyId=${key.id}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(403);
      expect(denied.body.code).toBe('PREMIUM_REQUIRED');

      await http()
        .post(`/api/admin/users/${userId}/grant-premium`)
        .set('Authorization', `Bearer ${adminToken()}`)
        .send({ planId: premium.id, days: 30 })
        .expect(201);

      const ok = await http()
        .get(`/api/portal/servers/${server.id}/wireguard-config?deviceKeyId=${key.id}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(ok.text).toContain('Address = 10.30.0.2/32');
    });

    it('rejects unknown servers, OpenVPN servers, foreign/revoked keys and missing deviceKeyId', async () => {
      const server = await createWgServer();
      const ovpn = await http()
        .post('/api/admin/servers')
        .set('Authorization', `Bearer ${adminToken()}`)
        .send({ name: 'OVPN-001', country: 'France', countryCode: 'FR', city: 'Paris', tier: 'free', protocol: 'OPENVPN', ovpnConfig: 'client\n' })
        .expect(201);
      const a = await signup('a@test.com');
      const b = await signup('b@test.com');
      const keyA = await createKey(a.token);

      await http().get(`/api/portal/servers/nope/wireguard-config?deviceKeyId=${keyA.id}`).set('Authorization', `Bearer ${a.token}`).expect(404);
      await http().get(`/api/portal/servers/${ovpn.body.id}/wireguard-config?deviceKeyId=${keyA.id}`).set('Authorization', `Bearer ${a.token}`).expect(404);
      // Another customer's key
      await http().get(`/api/portal/servers/${server.id}/wireguard-config?deviceKeyId=${keyA.id}`).set('Authorization', `Bearer ${b.token}`).expect(404);
      // Missing deviceKeyId
      const missing = await http().get(`/api/portal/servers/${server.id}/wireguard-config`).set('Authorization', `Bearer ${a.token}`).expect(400);
      expect(missing.body.code).toBe('DEVICE_KEY_REQUIRED');
      // Revoked key
      await http().delete(`/api/portal/device-keys/${keyA.id}`).set('Authorization', `Bearer ${a.token}`).expect(200);
      await http().get(`/api/portal/servers/${server.id}/wireguard-config?deviceKeyId=${keyA.id}`).set('Authorization', `Bearer ${a.token}`).expect(404);
    });
  });

  describe('admin peer export', () => {
    it('exports peers as JSON and as wg-apply-peers.sh text lines, without private keys', async () => {
      const server = await createWgServer();
      const { token } = await signup();
      const key = await createKey(token);
      const peerOnce = key.wireguardPeers[0];

      const json = await http().get(`/api/admin/servers/${server.id}/peers`).set('Authorization', `Bearer ${adminToken()}`).expect(200);
      expect(json.body.peers).toHaveLength(1);
      expect(json.body.peers[0]).toMatchObject({ clientPublicKey: peerOnce.clientPublicKey, tunnelIp: '10.8.0.2', deviceLabel: 'Phone', userEmail: 'a@test.com' });
      expect(JSON.stringify(json.body)).not.toContain(peerOnce.clientPrivateKey);

      const text = await http().get(`/api/admin/servers/${server.id}/peers?format=text`).set('Authorization', `Bearer ${adminToken()}`).expect(200);
      expect(text.headers['content-type']).toMatch(/text\/plain/);
      expect(text.text).toBe(`${peerOnce.clientPublicKey} 10.8.0.2\n`);
    });
  });
});
