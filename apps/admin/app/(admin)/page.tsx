"use client";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import type { AdminStats, AdminSubscription, AuditLog } from "@/lib/types";
import { useDateRange, inRange, dayKey } from "@/context/DateRangeContext";
import Donut, { type DonutSlice } from "@/components/Donut";
function money(cents: number) { return `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`; }
function toList(v: unknown): Record<string, unknown>[] {
  if (Array.isArray(v)) return v as Record<string, unknown>[];
  if (v && typeof v === "object") { const o = v as Record<string, unknown>; for (const k of ["users", "items", "data", "records"]) if (Array.isArray(o[k])) return o[k] as Record<string, unknown>[]; }
  return [];
}
const DONUT_COLORS = ["#16B9FF", "#00D6B2", "#7C5CFF", "#FFB020", "#FF6B6B", "#38BDF8"];
export default function AdminDashboard() {
  const { start, end, prevStart, prevEnd, label } = useDateRange();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [invoices, setInvoices] = useState<Record<string, unknown>[]>([]);
  const [subscriptions, setSubscriptions] = useState<AdminSubscription[]>([]);
  const [users, setUsers] = useState<Record<string, unknown>[]>([]);
  const [servers, setServers] = useState<Record<string, unknown>[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    (async () => {
      try {
        const [s, inv, subs, logsRes, srv] = await Promise.all([api.adminStats(), api.adminInvoices(), api.adminSubscriptions(), api.adminAuditLogs(), api.adminServers()]);
        setStats(s); setInvoices(toList(inv)); setSubscriptions(Array.isArray(subs) ? subs : []); setLogs(Array.isArray(logsRes) ? logsRes : []); setServers(toList(srv));
        try { const u = await api.adminUsers(""); setUsers(toList(u)); } catch { setUsers([]); }
      } catch (e) { setError(e instanceof Error ? e.message : "Failed to load dashboard"); } finally { setLoading(false); }
    })();
  }, []);
  const period = useMemo(() => {
    const paid = (inv: Record<string, unknown>) => String(inv.status || "").toLowerCase() === "paid";
    const invIn = invoices.filter((i) => inRange(String(i.createdAt || i.paidAt || ""), start, end));
    const invPrev = invoices.filter((i) => inRange(String(i.createdAt || i.paidAt || ""), prevStart, prevEnd));
    const rev = invIn.filter(paid).reduce((a, i) => a + Number(i.amountCents || 0), 0);
    const revPrev = invPrev.filter(paid).reduce((a, i) => a + Number(i.amountCents || 0), 0);
    const newUsers = users.filter((u) => inRange(String(u.createdAt || ""), start, end));
    const newUsersPrev = users.filter((u) => inRange(String(u.createdAt || ""), prevStart, prevEnd));
    const subIn = subscriptions.filter((s) => inRange(String((s as unknown as Record<string, unknown>).createdAt || (s as unknown as Record<string, unknown>).currentPeriodStart || ""), start, end));
    const subPrev = subscriptions.filter((s) => inRange(String((s as unknown as Record<string, unknown>).createdAt || (s as unknown as Record<string, unknown>).currentPeriodStart || ""), prevStart, prevEnd));
    const days: { key: string; signups: number; revenue: number; subs: number }[] = [];
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const k = dayKey(d);
      days.push({ key: k, signups: users.filter((u) => String(u.createdAt || "").slice(0, 10) === k).length, revenue: invoices.filter(paid).filter((i) => String(i.createdAt || i.paidAt || "").slice(0, 10) === k).reduce((a, i) => a + Number(i.amountCents || 0), 0), subs: subscriptions.filter((s) => String((s as unknown as Record<string, unknown>).createdAt || "").slice(0, 10) === k).length });
    }
    const byCountry = new Map<string, { total: number; load: number }>();
    servers.forEach((s) => { const c = String(s.country || s.location || "Unknown"); const e = byCountry.get(c) || { total: 0, load: 0 }; e.total += 1; e.load += Number(s.loadPercent ?? s.load ?? 0); byCountry.set(c, e); });
    const countryHealth = [...byCountry.entries()].map(([country, v]) => ({ country, count: v.total, avgLoad: v.total ? Math.round(v.load / v.total) : 0 })).sort((a, b) => b.count - a.count).slice(0, 8);
    const tierCounts = new Map<string, number>();
    subscriptions.forEach((s) => { const t = s.tier || s.planName || "Other"; tierCounts.set(t, (tierCounts.get(t) || 0) + 1); });
    const donut: DonutSlice[] = [...tierCounts.entries()].map(([label, value], i) => ({ label, value, color: DONUT_COLORS[i % DONUT_COLORS.length] }));
    return { invIn, rev, revPrev, newUsers, newUsersPrev, subIn, subPrev, days, countryHealth, donut };
  }, [invoices, users, subscriptions, servers, start, end, prevStart, prevEnd]);
  const maxSignups = Math.max(1, ...period.days.map((d) => d.signups));
  const maxRevenue = Math.max(1, ...period.days.map((d) => d.revenue));
  const maxSubs = Math.max(1, ...period.days.map((d) => d.subs));
  if (loading) return <div className="p-6 text-muted">Loading dashboard…</div>;
  if (error) return <div className="p-6"><p className="text-red-400">{error}</p></div>;
  const delta = (cur: number, prev: number) => (prev === 0 ? (cur > 0 ? `+${cur} vs previous period` : "No activity in previous period") : `${cur >= prev ? "+" : ""}${(((cur - prev) / prev) * 100).toFixed(0)}% vs previous period`);
  const cards: { label: string; value: string; note?: string }[] = [
    { label: "Total Users", value: String(stats?.users ?? 0), note: `${period.newUsers.length} new in period · ${delta(period.newUsers.length, period.newUsersPrev.length)}` },
    { label: "Active Subscriptions", value: String(stats?.activeSubscriptions ?? 0), note: `${period.subIn.length} started in period · ${delta(period.subIn.length, period.subPrev.length)}` },
    { label: "Premium Users", value: String(stats?.premiumUsers ?? 0), note: "Current total" },
    { label: "Total Revenue", value: money(stats?.revenueCents ?? 0), note: `${money(period.rev)} in period · ${delta(period.rev, period.revPrev)}` },
    { label: "Invoices", value: String(stats?.invoices ?? 0), note: `${period.invIn.length} in period` },
    { label: "Enabled Servers", value: String(stats?.serversEnabled ?? 0), note: "Current total" },
    { label: "Active Coupons", value: String(stats?.couponsActive ?? 0), note: "Current total" },
  ];
  const maxLoad = Math.max(1, ...period.countryHealth.map((c) => c.avgLoad));
  const sortedUsers = [...users].sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  const sortedInvoices = [...invoices].sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  return (
    <div className="space-y-6 p-4 lg:p-6">
      <div><h1 className="text-2xl font-bold">Dashboard</h1><p className="text-sm text-muted">Period: {label} — all figures are from the live API.</p></div>
      <section aria-label="Stat cards"><div className="grid grid-cols-2 gap-3 lg:grid-cols-4 xl:grid-cols-7">{cards.map((t) => (<div key={t.label} className="rounded-2xl border border-line bg-card p-4"><p className="text-xs text-muted">{t.label}</p><p className="mt-1 text-xl font-bold">{t.value}</p>{t.note && <p className="mt-1 text-[11px] text-muted">{t.note}</p>}</div>))}</div></section>
      <section className="grid gap-3 lg:grid-cols-2" aria-label="Per-day charts">
        <div className="rounded-2xl border border-line bg-card p-4"><h3 className="font-semibold">Revenue per day</h3><p className="text-xs text-muted">{label} — paid invoices only.</p>{period.days.reduce((a, d) => a + d.revenue, 0) === 0 ? <p className="mt-4 text-sm text-muted">No paid-invoice revenue in this period.</p> : (<div className="mt-4 flex h-32 items-end gap-1">{period.days.map((d) => (<div key={d.key} title={`${d.key}: ${money(d.revenue)}`} className="flex-1 rounded-t bg-gradient-to-t from-[#16B9FF] to-[#00D6B2]" style={{ height: `${Math.max(2, (d.revenue / maxRevenue) * 100)}%` }} />))}</div>)}<p className="mt-2 text-xs text-muted">{period.days[0]?.key} — {period.days[period.days.length - 1]?.key}</p></div>
        <div className="rounded-2xl border border-line bg-card p-4"><h3 className="font-semibold">Signups & new subscriptions per day</h3><p className="text-xs text-muted">{label} — from user and subscription records.</p>{period.days.reduce((a, d) => a + d.signups + d.subs, 0) === 0 ? <p className="mt-4 text-sm text-muted">No signups or new subscriptions in this period.</p> : (<div className="mt-4 flex h-32 items-end gap-1">{period.days.map((d) => (<div key={d.key} title={`${d.key}: ${d.signups} signups, ${d.subs} subscriptions`} className="flex flex-1 items-end gap-0.5"><div className="flex-1 rounded-t bg-[#16B9FF]" style={{ height: `${Math.max(2, (d.signups / maxSignups) * 100)}%` }} /><div className="flex-1 rounded-t bg-[#00D6B2]" style={{ height: `${Math.max(2, (d.subs / maxSubs) * 100)}%` }} /></div>))}</div>)}<p className="mt-2 text-xs text-muted">Blue = signups, teal = new subscriptions. {period.days[0]?.key} — {period.days[period.days.length - 1]?.key}</p></div>
      </section>
      <section className="grid gap-3 lg:grid-cols-2">
        <div className="rounded-2xl border border-line bg-card p-4"><h3 className="font-semibold">Server Health by Country</h3><p className="text-xs text-muted">Average load % from the real servers list.</p>{period.countryHealth.length === 0 ? <p className="mt-3 text-sm text-muted">No servers yet.</p> : (<ul className="mt-3 space-y-3">{period.countryHealth.map((c) => (<li key={c.country}><div className="flex justify-between text-sm"><span>{c.country} <span className="text-muted">({c.count} server{c.count === 1 ? "" : "s"})</span></span><span>{c.avgLoad}% load</span></div><div className="mt-1 h-2 rounded-full bg-selected"><div className="h-2 rounded-full bg-gradient-to-r from-[#16B9FF] to-[#00D6B2]" style={{ width: `${Math.max(2, (c.avgLoad / maxLoad) * 100)}%` }} /></div></li>))}</ul>)}</div>
        <div className="rounded-2xl border border-line bg-card p-4"><h3 className="font-semibold">Plan Distribution</h3><p className="text-xs text-muted">From real subscriptions.</p><div className="mt-3"><Donut slices={period.donut} /></div></div>
      </section>
      <section className="grid gap-3 lg:grid-cols-2">
        <div className="rounded-2xl border border-line bg-card p-4"><h3 className="font-semibold">Recent Payments</h3>{sortedInvoices.length === 0 ? <p className="mt-3 text-sm text-muted">No invoices yet.</p> : (<ul className="mt-3 space-y-2 text-sm">{sortedInvoices.slice(0, 5).map((i) => (<li key={String(i.id)} className="flex justify-between gap-2"><span className="truncate text-muted">{String(i.userEmail || i.userId || "—")} · {String(i.createdAt || "").slice(0, 10)}</span><span>{money(Number(i.amountCents || 0))} · {String(i.status || "")}</span></li>))}</ul>)}</div>
        <div className="rounded-2xl border border-line bg-card p-4"><h3 className="font-semibold">New Users</h3>{sortedUsers.length === 0 ? <p className="mt-3 text-sm text-muted">No users yet.</p> : (<ul className="mt-3 space-y-2 text-sm">{sortedUsers.slice(0, 5).map((u) => (<li key={String(u.id)} className="flex justify-between gap-2"><span className="truncate text-muted">{String(u.name || u.email || "—")} · {String(u.email || "")}</span><span>{String(u.createdAt || "").slice(0, 10)}</span></li>))}</ul>)}</div>
      </section>
      <p className="text-center text-xs text-muted">Operational metrics only — Biku does not log user browsing activity.</p>
    </div>
  );
}
