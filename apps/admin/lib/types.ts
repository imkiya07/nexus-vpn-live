export type BillingPeriod = "monthly" | "yearly" | "two_year";

export interface SiteMetric {
  label: string;
  value: string;
  sub: string;
}

export interface SiteFeature {
  title: string;
  text: string;
}

export interface SiteData {
  brandName: string;
  supportEmail: string;
  paymentsConfigured: boolean;
  metrics: SiteMetric[];
  features: SiteFeature[];
  hero: { badge: string; title: string; subtitle: string; trustedBy: string };
  faqs: { q: string; a: string }[];
}

export interface Plan {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  monthlyPriceCents: number;
  yearlyPriceCents: number;
  twoYearPriceCents: number;
  features: string[];
  highlighted: boolean;
  tier: "free" | "premium";
  active?: boolean;
}

export type ServerProtocol = "OPENVPN" | "WIREGUARD";

export interface PublicServer {
  id: string;
  name: string;
  country: string;
  countryCode: string;
  city: string;
  tier: "free" | "premium";
  speedMbps: number;
  loadPercent: number;
  sessions: number;
  protocol: ServerProtocol;
  // WireGuard endpoint material — present only when protocol === "WIREGUARD".
  endpointHost?: string;
  endpointPort?: number;
  serverPublicKey?: string;
  dnsServers?: string;
  mtu?: number;
  addressRange?: string;
}

export interface PortalServer extends PublicServer {
  accessible: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  createdAt?: string;
}

export interface Subscription {
  planName: string;
  planSlug: string;
  tier: string;
  status: string;
  period: BillingPeriod | string;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  planId?: string;
  source?: string;
}

export interface PortalOverview {
  user: User;
  subscription: Subscription | null;
  deviceKeyCount: number;
}

export interface Invoice {
  id: string;
  number: string;
  amountCents: number;
  currency: string;
  status: string;
  description: string;
  createdAt: string;
  periodStart: string | null;
  periodEnd: string | null;
  userEmail?: string;
  userName?: string;
  userId?: string;
  refundRequestedAt?: string | null;
}

export interface DeviceKey {
  id: string;
  label: string;
  fingerprint: string;
  status: string;
  createdAt: string;
  lastUsedAt: string | null;
}

/** WireGuard peer created with a device key; clientPrivateKey is present
 *  ONLY in the create/rotate response (shown once, like the key secret). */
export interface WgPeerOnce {
  serverId: string;
  serverName: string;
  clientPublicKey: string;
  tunnelIp: string;
  clientPrivateKey: string;
}

export interface CouponValidation {
  valid: boolean;
  code: string;
  planId: string;
  period: BillingPeriod;
  listPriceCents: number;
  discountCents: number;
  totalCents: number;
  reason?: string;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: "admin" | "support";
}

export interface AdminStats {
  users: number;
  activeSubscriptions: number;
  premiumUsers: number;
  invoices: number;
  revenueCents: number;
  serversEnabled: number;
  couponsActive: number;
}

export interface AdminCustomer {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  suspendedAt?: string | null;
  subscription?: Subscription | null;
}

export interface TicketMessage {
  id: string;
  ticketId: string;
  sender: string;
  body: string;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  userId?: string | null;
  email: string;
  subject: string;
  status: string;
  priority: string;
  createdAt: string;
  updatedAt: string;
  messages: TicketMessage[];
  messageCount?: number;
  lastMessageAt?: string;
  user?: { id: string; name: string; email: string } | null;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  audience: string;
  status: string;
  createdAt: string;
  sentAt?: string | null;
}

export interface ApiKeyRecord {
  id: string;
  name: string;
  keyPrefix: string;
  lastUsedAt?: string | null;
  revokedAt?: string | null;
  createdAt: string;
  key?: string;
}

export interface RolePermissionEntry {
  role: string;
  module: string;
  level: string;
}

export interface RolePermissionMatrix {
  roles: string[];
  modules: string[];
  permissions: RolePermissionEntry[];
}

export interface AdminUserRecord {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  type: "percent" | "fixed";
  value: number;
  expiresAt: string | null;
  maxRedemptions: number | null;
  planIds: string[];
  active: boolean;
  redemptionCount?: number;
}

export interface AdminServer extends PublicServer {
  ovpnConfig?: string;
  enabled: boolean;
  source: string;
}

export interface AdminServerPeer {
  deviceKeyId: string;
  deviceLabel: string;
  userEmail: string;
  clientPublicKey: string;
  tunnelIp: string;
  createdAt: string;
}

export interface AdminSettings {
  brandName?: string;
  supportEmail?: string;
  hero?: { badge: string; title: string; subtitle: string; trustedBy: string };
  metrics?: SiteMetric[];
  features?: SiteFeature[];
  stripeConfigured: boolean;
  mailgunConfigured: boolean;
  [key: string]: unknown;
}

export interface AuditLog {
  id: string;
  adminEmail: string;
  action: string;
  entity: string;
  entityId: string | null;
  details: string | null;
  createdAt: string;
}

export interface AdminSubscription extends Subscription {
  id: string;
  userId?: string;
  userEmail?: string;
  userName?: string;
  createdAt?: string;
}
