"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api, formatDate, formatMoney } from "@/lib/api";
import type {
  AdminServer,
  AdminStats,
  AdminSubscription,
  AuditLog,
  Invoice,
} from "@/lib/types";
import { Card, ErrorBox, Loading, Pill } from "@/components/ui";

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [subscriptions, setSubscriptions] = useState<AdminSubscription[]>([]);
  const [servers, setServers] = useState<AdminServer[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      api.adminStats(),
      api.adminInvoices().catch(() => [] as Invoice[]),
      api.adminSubscriptions().catch(() => [] as AdminSubscription[]),
      api.adminServers().catch(() => [] as AdminServer[]),
      api.adminAuditLogs().catch(() => [] as AuditLog[]),
    ])
      .then(([s, inv, sub, srv, lg]) => {
        setStats(s);
        setInvoices(inv);
        setSubscriptions(sub);
        setServers(srv);
        setLogs(lg);
      })
      .catch(() => setError("Could not load admin statistics."));
  }, []);

  const mix = useMemo(() => {
    const active = subscriptions.filter(
      (s) => s.status === "active" || s.status === "trialing",
    );
    const total = Math.max(active.length, 1);
    const premium = active.filter((s) => s.tier === "premium").length;
    const twoYear = active.filter((s) => s.period === "two_year").length;
    const premiumOnly = premium - twoYear;
    return [
      { plan: "FREE", percent: Math.round(((stats?.users ?? 0) - active.length < 0 ? 0 : (stats?.users ?? 0) - active.length) / Math.max(stats?.users ?? 1, 1) * 100) },
      { plan: "PREMIUM", percent: Math.round((premiumOnly / total) * 100) },
      { plan: "2-YEAR", percent: Math.round((twoYear / total) * 100) },
    ];
  }, [subscriptions, stats]);

  const monthlyRevenue = useMemo(() => {
    const byMonth = new Map<string, number>();
    for (const inv of invoices) {
      if (inv.status !== "paid") continue;
      const d = new Date(inv.createdAt);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      byMonth.set(key, (byMonth.get(key) ?? 0) + inv.amountCents);
    }
    const entries = [...byMonth.entries()].slice(-7);
    return entries.map(([, v]) => v);
  }, [invoices]);

  if (error) return <ErrorBox message={error} />;
  if (!stats) return <Loading label="Loading platform overview…" />;

  const maxBar = Math.max(...monthlyRevenue, 1);
  const kpis = [
    { label: "REVENUE (PAID INVOICES)", value: formatMoney(stats.revenueCents), sub: `${stats.invoices} invoices` },
    { label: "ACTIVE SUBSCRIBERS", value: String(stats.activeSubscriptions), sub: `${stats.premiumUsers} premium users` },
    { label: "TOTAL USERS", value: String(stats.users), sub: "Registered accounts" },
    { label: "SERVERS ENABLED", value: String(stats.serversEnabled), sub: `${stats.couponsActive} active coupons` },
  ];

  return (
    <div className="flex flex-col gap-[18px]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-bold">Platform overview</h1>
          <p className="mt-1 text-muted">
            Monitor growth, revenue and infrastructure health.
          </p>
        </div>
        <Pill>
          LIVE DATA ·{" "}
          {new Date()
            .toLocaleDateString("en-US", {
              month: "short",
              day: "2-digit",
              year: "numeric",
            })
            .toUpperCase()}
        </Pill>
      </div>

      <div className="grid gap-[18px] sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => (
          <Card key={k.label}>
            <p className="text-[11px] font-bold uppercase text-muted">{k.label}</p>
            <p className="mt-2 text-[28px] font-bold">{k.value}</p>
            <p className="text-success">{k.sub}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-[18px] xl:grid-cols-2">
        <Card>
          <h2 className="text-[17px] font-bold">Revenue performance</h2>
          <p className="mt-1 text-[28px] font-bold">{formatMoney(stats.revenueCents)}</p>
          <p className="text-muted">Revenue from paid invoices</p>
          {monthlyRevenue.length === 0 ? (
            <p className="mt-4 text-muted">No paid invoices yet — the chart will appear once revenue arrives.</p>
          ) : (
            <div className="mt-4 flex h-28 items-end gap-2">
              {monthlyRevenue.map((v, i) => (
                <div
                  key={i}
                  className={`w-[30px] rounded-[5px] ${i === monthlyRevenue.length - 1 ? "bg-cyan" : "bg-primary"}`}
                  style={{ height: `${Math.max(8, (v / maxBar) * 100)}%` }}
                  title={formatMoney(v)}
                />
              ))}
            </div>
          )}
        </Card>

        <Card>
          <h2 className="text-[17px] font-bold">Plan distribution</h2>
          <p className="mt-1 text-[28px] font-bold">{stats.activeSubscriptions}</p>
          <p className="text-muted">Active subscriptions</p>
          <ul className="mt-4 flex flex-col gap-2">
            {mix.map((m) => (
              <li key={m.plan} className="flex items-center gap-3">
                <span className="w-20 font-bold">{m.plan}</span>
                <span className="h-2 flex-1 rounded-full bg-secondary-btn">
                  <span
                    className="block h-2 rounded-full bg-primary"
                    style={{ width: `${Math.min(100, Math.max(0, m.percent))}%` }}
                  />
                </span>
                <span className="text-muted">{m.percent}%</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card>
        <div className="flex items-center justify-between">
          <h2 className="text-[17px] font-bold">Recent transactions</h2>
          <Link href="/admin/invoices" className="font-bold text-cyan hover:underline">
            View all →
          </Link>
        </div>
        {invoices.length === 0 ? (
          <p className="mt-3 text-muted">No transactions yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left">
              <thead>
                <tr className="text-[11px] font-bold uppercase text-muted">
                  <th className="py-2">CUSTOMER</th>
                  <th className="py-2">TRANSACTION</th>
                  <th className="py-2">AMOUNT</th>
                  <th className="py-2">DATE</th>
                  <th className="py-2">STATUS</th>
                </tr>
              </thead>
              <tbody>
                {invoices.slice(0, 5).map((inv) => (
                  <tr key={inv.id} className="border-t border-secondary-btn">
                    <td className="py-2">{inv.userName ?? inv.userEmail ?? "—"}</td>
                    <td className="py-2 text-muted">{inv.number}</td>
                    <td className="py-2">{formatMoney(inv.amountCents)}</td>
                    <td className="py-2 text-muted">{formatDate(inv.createdAt)}</td>
                    <td className="py-2">
                      {inv.status === "paid" ? (
                        <span className="font-bold text-success">SUCCEEDED</span>
                      ) : inv.status === "pending" ? (
                        <span className="font-bold text-warning">PENDING</span>
                      ) : (
                        <span className="font-bold uppercase">{inv.status}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="grid gap-[18px] xl:grid-cols-2">
        <Card>
          <h2 className="text-[17px] font-bold">VPN server health</h2>
          {servers.length === 0 ? (
            <p className="mt-3 text-muted">No servers configured yet.</p>
          ) : (
            <ul className="mt-3 flex flex-col gap-2">
              {servers.slice(0, 6).map((s) => (
                <li key={s.id} className="flex items-center justify-between">
                  <span>
                    {s.country} · {s.city} — {s.name}
                  </span>
                  {s.enabled ? (
                    s.loadPercent >= 85 ? (
                      <span className="font-bold text-warning">DEGRADED</span>
                    ) : (
                      <span className="font-bold text-success">HEALTHY</span>
                    )
                  ) : (
                    <span className="font-bold text-muted">DISABLED</span>
                  )}
                </li>
              ))}
            </ul>
          )}
          <Link href="/admin/servers" className="mt-4 inline-block font-bold text-cyan hover:underline">
            Manage servers →
          </Link>
        </Card>

        <Card>
          <h2 className="text-[17px] font-bold">Security events</h2>
          {logs.length === 0 ? (
            <p className="mt-3 text-muted">No audit events yet.</p>
          ) : (
            <ul className="mt-3 flex flex-col gap-2">
              {logs.slice(0, 5).map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-3">
                  <span>
                    {l.action} · {l.entity}
                  </span>
                  <span className="text-muted">
                    {new Date(l.createdAt).toLocaleTimeString("en-US", {
                      hour: "2-digit",
                      minute: "2-digit",
                      hour12: false,
                    })}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <Link href="/admin/audit" className="mt-4 inline-block font-bold text-cyan hover:underline">
            View audit log →
          </Link>
        </Card>
      </div>
    </div>
  );
}
