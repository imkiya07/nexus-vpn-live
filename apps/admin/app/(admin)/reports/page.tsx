"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { downloadCsv } from "@/lib/csv";
import { toast } from "@/lib/toast";
function toList(v: unknown): Record<string, unknown>[] { if (Array.isArray(v)) return v as Record<string, unknown>[]; if (v && typeof v === "object") { const o = v as Record<string, unknown>; for (const k of ["users", "items", "data"]) if (Array.isArray(o[k])) return o[k] as Record<string, unknown>[]; } return []; }
function dayStr(d: Date) { return d.toISOString().slice(0, 10); }
export default function ReportsPage() {
  const [users, setUsers] = useState<Record<string, unknown>[]>([]);
  const [invoices, setInvoices] = useState<Record<string, unknown>[]>([]);
  const [servers, setServers] = useState<Record<string, unknown>[]>([]);
  const [logs, setLogs] = useState<Record<string, unknown>[]>([]);
  const [subs, setSubs] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => { (async () => { try { const [u, inv, srv, l, s] = await Promise.all([api.adminUsers(""), api.adminInvoices(), api.adminServers(), api.adminAuditLogs(), api.adminSubscriptions()]); setUsers(toList(u)); setInvoices(toList(inv)); setServers(toList(srv)); setLogs(toList(l)); setSubs(Array.isArray(s) ? s as unknown as Record<string, unknown>[] : []); } catch (e) { setError(e instanceof Error ? e.message : "Failed to load reports"); } finally { setLoading(false); } })(); }, []);
  const today = dayStr(new Date());
  const inLast = (iso: string, days: number) => { const t = new Date(iso).getTime(); if (Number.isNaN(t)) return false; const now = Date.now(); return t >= now - days * 86400000 && t <= now; };
  const paid = (i: Record<string, unknown>) => String(i.status || "").toLowerCase() === "paid";
  const todayUsers = users.filter((u) => String(u.createdAt || "").slice(0, 10) === today);
  const todayInvoices = invoices.filter((i) => String(i.createdAt || "").slice(0, 10) === today);
  const weekUsers = users.filter((u) => inLast(String(u.createdAt || ""), 7));
  const monthInvoices = invoices.filter((i) => inLast(String(i.createdAt || ""), 30));
  const monthRevenue = monthInvoices.filter(paid).reduce((a, i) => a + Number(i.amountCents || 0), 0);
  const exportDaily = () => { downloadCsv(`daily-operations-${today}.csv`, ["type", "id", "email_or_user", "amount_cents", "status", "date"], [...todayUsers.map((u) => ["user", String(u.id), String(u.email || ""), "", "", String(u.createdAt || "")]), ...todayInvoices.map((i) => ["invoice", String(i.id), String(i.userEmail || i.userId || ""), Number(i.amountCents || 0), String(i.status || ""), String(i.createdAt || "")])]); toast("Daily operations CSV downloaded"); };
  const exportWeekly = () => { const rows: (string | number)[][] = []; for (let d = 6; d >= 0; d--) { const dt = new Date(); dt.setDate(dt.getDate() - d); const k = dayStr(dt); rows.push([k, users.filter((u) => String(u.createdAt || "").slice(0, 10) === k).length, invoices.filter((i) => String(i.createdAt || "").slice(0, 10) === k && paid(i)).reduce((a, i) => a + Number(i.amountCents || 0), 0)]); } downloadCsv("weekly-growth.csv", ["date", "new_users", "paid_revenue_cents"], rows); toast("Weekly growth CSV downloaded"); };
  const exportMonthly = () => { downloadCsv("monthly-financial.csv", ["id", "user_email", "amount_cents", "status", "date"], monthInvoices.map((i) => [String(i.id), String(i.userEmail || i.userId || ""), Number(i.amountCents || 0), String(i.status || ""), String(i.createdAt || "")])); toast("Monthly financial CSV downloaded"); };
  const exportAnnual = () => { downloadCsv("annual-audit.csv", ["id", "action", "admin_email", "date"], logs.map((l) => [String(l.id), String(l.action || ""), String(l.adminEmail || ""), String(l.createdAt || "")])); toast("Annual audit CSV downloaded"); };
  if (loading) return <div className="p-6 text-muted">Loading reports…</div>;
  if (error) return <div className="p-6"><p className="text-red-400">{error}</p></div>;
  const cards = [
    { title: "Daily Operations", desc: `${todayUsers.length} new users and ${todayInvoices.length} invoices today (${today}).`, onExport: exportDaily },
    { title: "Weekly Growth", desc: `${weekUsers.length} new users in the last 7 days.`, onExport: exportWeekly },
    { title: "Monthly Financial", desc: `${monthInvoices.length} invoices in the last 30 days, $${(monthRevenue / 100).toFixed(2)} paid revenue.`, onExport: exportMonthly },
    { title: "Annual Audit", desc: `${logs.length} audit-log entries, ${users.length} users, ${invoices.length} invoices and ${servers.length} servers in total.`, onExport: exportAnnual },
  ];
  return (
    <div className="space-y-6 p-4 lg:p-6">
      <div><h1 className="text-2xl font-bold">Reports</h1><p className="text-sm text-muted">Every export is generated in your browser from live API data. For a PDF, use your browser Print function (Print this page) — the reports print as a document.</p></div>
      <div className="grid gap-3 md:grid-cols-2">
        {cards.map((c) => (<div key={c.title} className="rounded-2xl border border-line bg-card p-5"><h3 className="font-bold">{c.title}</h3><p className="mt-1 text-sm text-muted">{c.desc}</p><div className="mt-4 flex gap-2"><button onClick={c.onExport} className="rounded-xl bg-gradient-to-r from-[#16B9FF] to-[#00D6B2] px-3 py-2 text-sm font-semibold text-[#07111F]">Download CSV</button><button onClick={() => window.print()} className="rounded-xl border border-line px-3 py-2 text-sm">Print / PDF</button></div></div>))}
      </div>
      <p className="text-center text-xs text-muted">Operational metrics only — Biku does not log user browsing activity.</p>
    </div>
  );
}
