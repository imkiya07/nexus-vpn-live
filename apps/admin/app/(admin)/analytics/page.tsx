"use client";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { useDateRange, inRange, dayKey } from "@/context/DateRangeContext";
import Donut, { type DonutSlice } from "@/components/Donut";
function money(cents: number) { return `$${(cents / 100).toFixed(2)}`; }
function toList(v: unknown): Record<string, unknown>[] { if (Array.isArray(v)) return v as Record<string, unknown>[]; if (v && typeof v === "object") { const o = v as Record<string, unknown>; for (const k of ["users", "items", "data"]) if (Array.isArray(o[k])) return o[k] as Record<string, unknown>[]; } return []; }
const COLORS = ["#2563EB", "#60A5FA", "#7C3AED", "#F59E0B", "#DC2626", "#93C5FD"];
export default function AnalyticsPage() {
  const { start, end, label } = useDateRange();
  const [servers, setServers] = useState<Record<string, unknown>[]>([]);
  const [subs, setSubs] = useState<Record<string, unknown>[]>([]);
  const [users, setUsers] = useState<Record<string, unknown>[]>([]);
  const [invoices, setInvoices] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => { (async () => { try { const [srv, s, u, inv] = await Promise.all([api.adminServers(), api.adminSubscriptions(), api.adminUsers(""), api.adminInvoices()]); setServers(toList(srv)); setSubs(Array.isArray(s) ? s as unknown as Record<string, unknown>[] : []); setUsers(toList(u)); setInvoices(toList(inv)); } catch (e) { setError(e instanceof Error ? e.message : "Failed to load analytics"); } finally { setLoading(false); } })(); }, []);
  const data = useMemo(() => {
    const proto = new Map<string, number>(); servers.forEach((s) => { const p = String(s.protocol || "Unknown"); proto.set(p, (proto.get(p) || 0) + 1); });
    const protocol: DonutSlice[] = [...proto.entries()].map(([l, v], i) => ({ label: l, value: v, color: COLORS[i % COLORS.length] }));
    const tiers = new Map<string, number>(); subs.forEach((s) => { const t = String(s.tier || s.planName || "Other"); tiers.set(t, (tiers.get(t) || 0) + 1); });
    const plans: DonutSlice[] = [...tiers.entries()].map(([l, v], i) => ({ label: l, value: v, color: COLORS[i % COLORS.length] }));
    const days: { key: string; signups: number; revenue: number }[] = [];
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) { const k = dayKey(d); days.push({ key: k, signups: users.filter((u) => String(u.createdAt || "").slice(0, 10) === k).length, revenue: invoices.filter((i) => String(i.status || "").toLowerCase() === "paid" && String(i.createdAt || i.paidAt || "").slice(0, 10) === k).reduce((a, i) => a + Number(i.amountCents || 0), 0) }); }
    return { protocol, plans, days };
  }, [servers, subs, users, invoices, start, end]);
  const maxS = Math.max(1, ...data.days.map((d) => d.signups));
  const maxR = Math.max(1, ...data.days.map((d) => d.revenue));
  if (loading) return <div className="p-6 text-muted">Loading analytics…</div>;
  if (error) return <div className="p-6"><p className="text-danger">{error}</p></div>;
  return (
    <div className="space-y-6 p-4 lg:p-6">
      <div><h1 className="text-[30px] font-extrabold leading-9 text-ink">Analytics</h1><p className="mt-1 text-sm text-muted">Period: {label}. Session and bandwidth statistics are not shown — the API does not provide them.</p></div>
      <section className="grid gap-3 lg:grid-cols-2">
        <div className="rounded-[18px] border border-line bg-card p-4 shadow-sm"><h3 className="font-semibold">Protocol Distribution</h3><p className="text-xs text-muted">From the real servers list (WireGuard vs OpenVPN counts).</p><div className="mt-3"><Donut slices={data.protocol} /></div></div>
        <div className="rounded-[18px] border border-line bg-card p-4 shadow-sm"><h3 className="font-semibold">Plan Distribution</h3><p className="text-xs text-muted">From real subscriptions.</p><div className="mt-3"><Donut slices={data.plans} /></div></div>
      </section>
      <section className="rounded-[18px] border border-line bg-card p-4 shadow-sm"><h3 className="font-semibold">Signups & revenue trend</h3><p className="text-xs text-muted">{label} — signups from user records, revenue from paid invoices.</p>{data.days.reduce((a, d) => a + d.signups + d.revenue, 0) === 0 ? <p className="mt-4 text-sm text-muted">No signups or paid revenue in this period.</p> : (<div className="mt-4 flex h-40 items-end gap-1">{data.days.map((d) => (<div key={d.key} title={`${d.key}: ${d.signups} signups, ${money(d.revenue)}`} className="flex flex-1 items-end gap-0.5"><div className="flex-1 rounded-t bg-[#2563EB]" style={{ height: `${Math.max(2, (d.signups / maxS) * 100)}%` }} /><div className="flex-1 rounded-t bg-gradient-to-t from-[#2563EB] to-[#60A5FA]" style={{ height: `${Math.max(2, (d.revenue / maxR) * 100)}%` }} /></div>))}</div>)}<p className="mt-2 text-xs text-muted">Royal blue = signups, blue gradient = revenue. {data.days[0]?.key} — {data.days[data.days.length - 1]?.key}</p></section>
      <p className="text-center text-xs text-muted">Operational metrics only — Biku does not log user browsing activity.</p>
    </div>
  );
}
