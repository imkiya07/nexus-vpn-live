import * as crypto from 'crypto';

/**
 * WireGuard primitives in pure TypeScript on Node's built-in crypto —
 * no native dependencies and no `wg` binary required.
 *
 * A WireGuard key is a Curve25519 (X25519) key: the private key is 32
 * random bytes and the public key is X25519(priv, basepoint), both
 * base64-encoded. Node's crypto supports X25519 natively; the raw key
 * bytes are recovered from the DER encodings by stripping their fixed
 * ASN.1 prefixes (verified against the RFC 7748 §6.1 test vector in
 * test/wireguard.spec.ts).
 */
const X25519_PKCS8_PREFIX = Buffer.from('302e020100300506032b656e04220420', 'hex'); // + 32-byte raw private key
const X25519_SPKI_PREFIX = Buffer.from('302a300506032b656e032100', 'hex'); // + 32-byte raw public key

function rawPrivateKey(priv: crypto.KeyObject): Buffer {
  const der = priv.export({ format: 'der', type: 'pkcs8' }) as Buffer;
  return Buffer.from(der).subarray(X25519_PKCS8_PREFIX.length);
}

function rawPublicKey(pub: crypto.KeyObject): Buffer {
  const der = pub.export({ format: 'der', type: 'spki' }) as Buffer;
  return Buffer.from(der).subarray(X25519_SPKI_PREFIX.length);
}

export interface WgKeyPair {
  privateKey: string; // base64, 44 chars — the value `wg genkey` prints
  publicKey: string; // base64, 44 chars — the value `wg pubkey` prints
}

export function generateWgKeyPair(): WgKeyPair {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('x25519');
  return {
    privateKey: rawPrivateKey(privateKey).toString('base64'),
    publicKey: rawPublicKey(publicKey).toString('base64'),
  };
}

/** Derive the WireGuard public key for a base64 private key. */
export function wgPublicKeyFromPrivate(privateKeyB64: string): string {
  const raw = Buffer.from(privateKeyB64, 'base64');
  if (raw.length !== 32) throw new Error('WireGuard private key must be 32 bytes');
  const priv = crypto.createPrivateKey({
    key: Buffer.concat([X25519_PKCS8_PREFIX, raw]),
    format: 'der',
    type: 'pkcs8',
  });
  return rawPublicKey(crypto.createPublicKey(priv)).toString('base64');
}

// ---------------------------------------------------------------------------
// At-rest encryption for client private keys (AES-256-GCM).
//
// Device-key *secrets* are only ever stored as sha256 hashes (see portal),
// but a WireGuard client private key must be recoverable so the API can
// render the owner's .conf file on demand. It is therefore stored
// encrypted with a key derived from the WG_ENCRYPTION_KEY env var
// (falling back to JWT_SECRET) and is decrypted only inside the config
// endpoint for the owning customer. Wire format: v1.<iv>.<tag>.<ciphertext>
// with each part base64.
// ---------------------------------------------------------------------------

function encryptionKey(): Buffer {
  const material = process.env.WG_ENCRYPTION_KEY || process.env.JWT_SECRET || '';
  if (!material) throw new Error('WG_ENCRYPTION_KEY (or JWT_SECRET) must be set to store WireGuard keys');
  return crypto.createHash('sha256').update(`nexus-wg:${material}`).digest();
}

export function encryptSecret(plaintext: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const ct = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ['v1', iv.toString('base64'), tag.toString('base64'), ct.toString('base64')].join('.');
}

export function decryptSecret(payload: string): string {
  const parts = payload.split('.');
  if (parts.length !== 4 || parts[0] !== 'v1') throw new Error('Unrecognized encrypted secret format');
  const [, ivB64, tagB64, ctB64] = parts;
  const decipher = crypto.createDecipheriv('aes-256-gcm', encryptionKey(), Buffer.from(ivB64, 'base64'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(ctB64, 'base64')), decipher.final()]).toString('utf8');
}

// ---------------------------------------------------------------------------
// IPv4 tunnel-address allocation inside a server's addressRange (CIDR).
// The server itself always takes the first host address (.1 in a /24);
// peers are allocated from the second host upward.
// ---------------------------------------------------------------------------

export function ipv4ToInt(ip: string): number {
  const parts = ip.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    throw new Error(`Invalid IPv4 address: ${ip}`);
  }
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
}

export function intToIpv4(n: number): string {
  return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
}

export interface CidrRange {
  network: number;
  broadcast: number;
  prefix: number;
  /** First assignable host address — reserved for the server itself. */
  serverIp: string;
}

export function parseCidr(cidr: string): CidrRange {
  const [ip, prefixStr] = cidr.split('/');
  const prefix = Number(prefixStr);
  if (!ip || !Number.isInteger(prefix) || prefix < 8 || prefix > 30) {
    throw new Error(`Invalid IPv4 CIDR (need /8–/30): ${cidr}`);
  }
  const hostBits = 32 - prefix;
  const network = (ipv4ToInt(ip) >>> hostBits) << hostBits;
  const broadcast = network + 2 ** hostBits - 1;
  return { network: network >>> 0, broadcast: broadcast >>> 0, prefix, serverIp: intToIpv4((network + 1) >>> 0) };
}

/**
 * Pick the next free peer address in `cidr` given the addresses already in
 * use. Skips the network address, the server's own address (first host)
 * and the broadcast address. Throws when the range is exhausted.
 */
export function nextFreeTunnelIp(cidr: string, usedIps: string[]): string {
  const { network, broadcast } = parseCidr(cidr);
  const used = new Set(usedIps.map((ip) => ipv4ToInt(ip)));
  for (let candidate = network + 2; candidate < broadcast; candidate++) {
    if (!used.has(candidate)) return intToIpv4(candidate >>> 0);
  }
  throw new Error(`Address range ${cidr} is exhausted`);
}
