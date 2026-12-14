const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api";

export const CUSTOMER_TOKEN_KEY = "nexus_customer_token";
export const ADMIN_TOKEN_KEY = "nexus_admin_token";

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function getToken(key: string): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(key);
}

export function setToken(key: string, token: string | null) {
  if (typeof window === "undefined") return;
  if (token) window.localStorage.setItem(key, token);
  else window.localStorage.removeItem(key);
}

async function request<T>(
  path: string,
  options: RequestInit & { tokenKey?: string; raw?: boolean } = {},
): Promise<T> {
  const { tokenKey, raw, headers, ...rest } = options;
  const finalHeaders: Record<string, string> = {
    ...(headers as Record<string, string> | undefined),
  };
  if (!raw && rest.body && typeof rest.body === "string") {
    finalHeaders["Content-Type"] = "application/json";
  }
  if (tokenKey) {
    const token = getToken(tokenKey);
    if (token) finalHeaders["Authorization"] = `Bearer ${token}`;
  }
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, { ...rest, headers: finalHeaders });
  } catch {
    throw new ApiError(0, "Cannot reach the server. Please try again later.");
  }
  if (raw) {
    if (!res.ok) {
      let msg = `Request failed (${res.status})`;
      let code: string | undefined;
      try {
        const data = (await res.json()) as { message?: string; code?: string };
        if (data.message) msg = data.message;
        code = data.code;
      } catch {
        /* keep default */
      }
      throw new ApiError(res.status, msg, code);
    }
    return res as unknown as T;
  }
  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }
  if (!res.ok) {
    const body = (data ?? {}) as { message?: string; code?: string };
    throw new ApiError(
      res.status,
      body.message ?? `Request failed (${res.status})`,
      body.code,
    );
  }
  return data as T;
}

const customer = { tokenKey: CUSTOMER_TOKEN_KEY };
const admin = { tokenKey: ADMIN_TOKEN_KEY };

export const api = {
  // ---- Public ----
  getSite: () => request<import("./types").SiteData>("/public/site"),
  getPlans: () => request<import("./types").Plan[]>("/public/plans"),
  getPublicServers: () =>
    request<import("./types").PublicServer[]>("/public/servers"),
  validateCoupon: (body: {
    code: string;
    planId: string;
    period: import("./types").BillingPeriod;
  }) =>
    request<import("./types").CouponValidation>("/public/coupons/validate", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  // ---- Customer auth ----
  signup: (body: { name: string; email: string; password: string }) =>
    request<{ token: string; user: import("./types").User }>("/auth/signup", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  login: (body: { email: string; password: string }) =>
    request<{ token: string; user: import("./types").User }>("/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  forgotPassword: (email: string) =>
    request<{ ok: boolean }>("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),
  resetPassword: (token: string, password: string) =>
    request<{ ok: boolean }>("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ token, password }),
    }),
  me: () => request<import("./types").User>("/auth/me", customer),

  // ---- Portal ----
  portalOverview: () =>
    request<import("./types").PortalOverview>("/portal/overview", customer),
  portalInvoices: () =>
    request<import("./types").Invoice[]>("/portal/invoices", customer),
  portalServers: () =>
    request<import("./types").PortalServer[]>("/portal/servers", customer),
  downloadServerConfig: async (serverId: string): Promise<Blob> => {
    const res = await request<Response>(
      `/portal/servers/${serverId}/config`,
      { ...customer, raw: true },
    );
    return res.blob();
  },
  downloadWireGuardConfig: async (
    serverId: string,
    deviceKeyId: string,
  ): Promise<Blob> => {
    const res = await request<Response>(
      `/portal/servers/${serverId}/wireguard-config?deviceKeyId=${encodeURIComponent(deviceKeyId)}`,
      { ...customer, raw: true },
    );
    return res.blob();
  },
  listDeviceKeys: () =>
    request<import("./types").DeviceKey[]>("/portal/device-keys", customer),
  createDeviceKey: (label: string) =>
    request<
      import("./types").DeviceKey & {
        secret: string;
        wireguardPeers: import("./types").WgPeerOnce[];
      }
    >("/portal/device-keys", {
      ...customer,
      method: "POST",
      body: JSON.stringify({ label }),
    }),
  revokeDeviceKey: (id: string) =>
    request<{ ok: boolean }>(`/portal/device-keys/${id}`, {
      ...customer,
      method: "DELETE",
    }),
  rotateDeviceKey: (id: string) =>
    request<
      import("./types").DeviceKey & {
        secret: string;
        wireguardPeers: import("./types").WgPeerOnce[];
      }
    >(`/portal/device-keys/${id}/rotate`, {
      ...customer,
      method: "POST",
    }),

  // ---- Billing ----
  billingSubscription: () =>
    request<import("./types").Subscription | null>(
      "/billing/subscription",
      customer,
    ),
  checkout: (body: {
    planId: string;
    period: import("./types").BillingPeriod;
    couponCode?: string;
  }) =>
    request<{ checkoutUrl: string }>("/billing/checkout", {
      ...customer,
      method: "POST",
      body: JSON.stringify(body),
    }),
  changePlan: (body: {
    planId: string;
    period: import("./types").BillingPeriod;
  }) =>
    request<{ ok: boolean }>("/billing/change-plan", {
      ...customer,
      method: "POST",
      body: JSON.stringify(body),
    }),
  cancelSubscription: (atPeriodEnd: boolean) =>
    request<{ ok: boolean }>("/billing/cancel", {
      ...customer,
      method: "POST",
      body: JSON.stringify({ atPeriodEnd }),
    }),

  // ---- Admin auth ----
  adminState: () =>
    request<{ setupRequired: boolean }>("/admin/auth/state"),
  adminSetup: (body: { name: string; email: string; password: string }) =>
    request<{ token: string; admin: import("./types").AdminUser }>(
      "/admin/auth/setup",
      { method: "POST", body: JSON.stringify(body) },
    ),
  adminLogin: (body: { email: string; password: string }) =>
    request<{ token: string; admin: import("./types").AdminUser }>(
      "/admin/auth/login",
      { method: "POST", body: JSON.stringify(body) },
    ),

  // ---- Admin ----
  adminStats: () => request<import("./types").AdminStats>("/admin/stats", admin),
  adminUsers: (search = "", page = 1) => {
    const qs = new URLSearchParams();
    if (search) qs.set("search", search);
    qs.set("page", String(page));
    return request<
      | import("./types").AdminCustomer[]
      | { users: import("./types").AdminCustomer[]; total: number; page: number }
    >(`/admin/users?${qs.toString()}`, admin);
  },
  adminUser: (id: string) =>
    request<import("./types").AdminCustomer>(`/admin/users/${id}`, admin),
  grantPremium: (id: string, planId: string, days: number) =>
    request<{ ok: boolean }>(`/admin/users/${id}/grant-premium`, {
      ...admin,
      method: "POST",
      body: JSON.stringify({ planId, days }),
    }),
  revokePremium: (id: string) =>
    request<{ ok: boolean }>(`/admin/users/${id}/revoke-premium`, {
      ...admin,
      method: "POST",
    }),
  adminPlans: () => request<import("./types").Plan[]>("/admin/plans", admin),
  createPlan: (body: Partial<import("./types").Plan>) =>
    request<import("./types").Plan>("/admin/plans", {
      ...admin,
      method: "POST",
      body: JSON.stringify(body),
    }),
  updatePlan: (id: string, body: Partial<import("./types").Plan>) =>
    request<import("./types").Plan>(`/admin/plans/${id}`, {
      ...admin,
      method: "PUT",
      body: JSON.stringify(body),
    }),
  deletePlan: (id: string) =>
    request<{ ok: boolean }>(`/admin/plans/${id}`, {
      ...admin,
      method: "DELETE",
    }),
  adminCoupons: () =>
    request<import("./types").Coupon[]>("/admin/coupons", admin),
  createCoupon: (body: Partial<import("./types").Coupon>) =>
    request<import("./types").Coupon>("/admin/coupons", {
      ...admin,
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateCoupon: (id: string, body: Partial<import("./types").Coupon>) =>
    request<import("./types").Coupon>(`/admin/coupons/${id}`, {
      ...admin,
      method: "PUT",
      body: JSON.stringify(body),
    }),
  deleteCoupon: (id: string) =>
    request<{ ok: boolean }>(`/admin/coupons/${id}`, {
      ...admin,
      method: "DELETE",
    }),
  adminSubscriptions: () =>
    request<import("./types").AdminSubscription[]>(
      "/admin/subscriptions",
      admin,
    ),
  adminInvoices: () =>
    request<import("./types").Invoice[]>("/admin/invoices", admin),
  adminServers: () =>
    request<import("./types").AdminServer[]>("/admin/servers", admin),
  createServer: (body: Partial<import("./types").AdminServer>) =>
    request<import("./types").AdminServer>("/admin/servers", {
      ...admin,
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateServer: (id: string, body: Partial<import("./types").AdminServer>) =>
    request<import("./types").AdminServer>(`/admin/servers/${id}`, {
      ...admin,
      method: "PUT",
      body: JSON.stringify(body),
    }),
  deleteServer: (id: string) =>
    request<{ ok: boolean }>(`/admin/servers/${id}`, {
      ...admin,
      method: "DELETE",
    }),
  adminServerPeers: (id: string) =>
    request<{
      server: { id: string; name: string; protocol: string };
      peers: import("./types").AdminServerPeer[];
    }>(`/admin/servers/${id}/peers`, admin),
  adminServerPeersText: async (id: string): Promise<string> => {
    const res = await request<Response>(`/admin/servers/${id}/peers?format=text`, {
      ...admin,
      raw: true,
    });
    return res.text();
  },
  adminSettings: () =>
    request<import("./types").AdminSettings>("/admin/settings", admin),
  updateSettings: (body: Record<string, unknown>) =>
    request<import("./types").AdminSettings>("/admin/settings", {
      ...admin,
      method: "PUT",
      body: JSON.stringify(body),
    }),
  adminAuditLogs: () =>
    request<import("./types").AuditLog[]>("/admin/audit-logs", admin),
  createUser: (body: { name: string; email: string; password: string; planId?: string; days?: number }) =>
    request<import("./types").AdminCustomer>("/admin/users", { ...admin, method: "POST", body: JSON.stringify(body) }),
  suspendUser: (id: string) =>
    request<{ id: string; suspendedAt: string | null }>(`/admin/users/${id}/suspend`, { ...admin, method: "PATCH" }),
  unsuspendUser: (id: string) =>
    request<{ id: string; suspendedAt: string | null }>(`/admin/users/${id}/unsuspend`, { ...admin, method: "PATCH" }),
  deleteUser: (id: string) =>
    request<{ ok: boolean }>(`/admin/users/${id}`, { ...admin, method: "DELETE" }),
  exportUser: (id: string) =>
    request<Record<string, unknown>>(`/admin/users/${id}/export`, admin),
  refundInvoice: (id: string) =>
    request<{ id: string; refundRequestedAt: string }>(`/admin/invoices/${id}/refund-request`, { ...admin, method: "POST" }),
  adminTickets: (status?: string) =>
    request<import("./types").SupportTicket[]>(`/admin/tickets${status ? `?status=${status}` : ""}`, admin),
  adminTicket: (id: string) =>
    request<import("./types").SupportTicket>(`/admin/tickets/${id}`, admin),
  replyTicket: (id: string, body: string) =>
    request<import("./types").TicketMessage>(`/admin/tickets/${id}/messages`, { ...admin, method: "POST", body: JSON.stringify({ body }) }),
  setTicketStatus: (id: string, status: string) =>
    request<import("./types").SupportTicket>(`/admin/tickets/${id}/status`, { ...admin, method: "PATCH", body: JSON.stringify({ status }) }),
  adminAnnouncements: () =>
    request<import("./types").Announcement[]>("/admin/announcements", admin),
  createAnnouncement: (body: { title: string; body: string; audience: string }) =>
    request<import("./types").Announcement>("/admin/announcements", { ...admin, method: "POST", body: JSON.stringify(body) }),
  deleteAnnouncement: (id: string) =>
    request<{ ok: boolean }>(`/admin/announcements/${id}`, { ...admin, method: "DELETE" }),
  adminApiKeys: () =>
    request<import("./types").ApiKeyRecord[]>("/admin/api-keys", admin),
  createApiKey: (name: string) =>
    request<import("./types").ApiKeyRecord>("/admin/api-keys", { ...admin, method: "POST", body: JSON.stringify({ name }) }),
  revokeApiKey: (id: string) =>
    request<{ ok: boolean }>(`/admin/api-keys/${id}`, { ...admin, method: "DELETE" }),
  cleanupAuditLogs: () =>
    request<{ removed: number }>("/admin/security/cleanup-audit-logs", { ...admin, method: "POST" }),
  adminRolePermissions: () =>
    request<import("./types").RolePermissionMatrix>("/admin/role-permissions", admin),
  setRolePermission: (role: string, module: string, level: string) =>
    request<import("./types").RolePermissionEntry>("/admin/role-permissions", { ...admin, method: "PUT", body: JSON.stringify({ role, module, level }) }),
  adminAdminUsers: () =>
    request<import("./types").AdminUserRecord[]>("/admin/admin-users", admin),
  createAdminUser: (body: { name: string; email: string; password: string; role: string }) =>
    request<import("./types").AdminUserRecord>("/admin/admin-users", { ...admin, method: "POST", body: JSON.stringify(body) }),
};

export function formatMoney(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
}

export function flagEmoji(countryCode: string): string {
  if (!countryCode || countryCode.length !== 2) return "🌐";
  const base = 0x1f1e6;
  return countryCode
    .toUpperCase()
    .split("")
    .map((c) => String.fromCodePoint(base + c.charCodeAt(0) - 65))
    .join("");
}
