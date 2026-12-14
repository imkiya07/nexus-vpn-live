"use client";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import type { AdminCustomer, Plan } from "@/lib/types";
import { toast } from "@/lib/toast";
function money(cents: number) { return `$${(cents / 100).toFixed(2)}`; }
function AdminUsersPage() {
  const searchParams = useSearchParams();
  const initialQ = searchParams.get("q") || "";
  const [q, setQ] = useState(initialQ);
  const [users, setUsers] = useState<AdminCustomer[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [grantFor, setGrantFor] = useState<string | null>(null);
  const [grantPlanId, setGrantPlanId] = useState("");
  const [grantDays, setGrantDays] = useState(30);
  const [detail, setDetail] = useState<Record<string, unknown> | null>(null);
  const [detailInvoices, setDetailInvoices] = useState<Record<string, unknown>[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const res = await api.adminUsers(q);
      if (Array.isArray(res)) { setUsers(res); setTotal(res.length); setPage(1); } else { setUsers(res.users); setTotal(res.total); setPage(res.page); }
    } catch (e) { setError(e instanceof Error ? e.message : "Failed to load users"); } finally { setLoading(false); }
  }, [q]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { api.adminPlans().then(setPlans).catch(() => setPlans([])); }, []);
  useEffect(() => { if (initialQ) setQ(initialQ); }, [initialQ]);
  const premiumCount = users.filter((u) => u.subscription && u.subscription.status === "active").length;
  const openDetail = async (id: string) => {
    setDetailLoading(true); setDetail(null); setDetailInvoices([]);
    try {
      const d = await api.adminUser(id);
      setDetail(d as unknown as Record<string, unknown>);
      const inv = await api.adminInvoices();
      const list = Array.isArray(inv) ? inv : [];
      setDetailInvoices(list.filter((i) => String((i as unknown as Record<string, unknown>).userId || "") === id || String((i as unknown as Record<string, unknown>).userEmail || "") === String((d as AdminCustomer).email || "")) as unknown as Record<string, unknown>[]);
    } catch (e) { toast(e instanceof Error ? e.message : "Failed to load user", "error"); } finally { setDetailLoading(false); }
  };
  const grant = async (userId: string) => {
    try { await api.grantPremium(userId, grantPlanId, Number(grantDays) || 30); toast("Premium granted"); setGrantFor(null); load(); } catch (e) { toast(e instanceof Error ? e.message : "Grant failed", "error"); }
  };
  const revoke = async (userId: string) => {
    try { await api.revokePremium(userId); toast("Premium revoked"); load(); } catch (e) { toast(e instanceof Error ? e.message : "Revoke failed", "error"); }
  };
  const freeCount = users.length - premiumCount;
  return (
    <div className="space-y-6 p-4 lg:p-6">
      <div><h1 className="text-2xl font-bold">Users</h1><p className="text-sm text-muted">All accounts from the live API. No user can be added, suspended or deleted here — the API provides no such action.</p></div>
      <div className="flex flex-wrap gap-2" aria-label="Summary">
        <span className="rounded-full border border-line bg-card px-3 py-1 text-sm">{total} matching</span>
        <span className="rounded-full border border-line bg-card px-3 py-1 text-sm">{premiumCount} premium on this page</span>
        <span className="rounded-full border border-line bg-card px-3 py-1 text-sm">{freeCount} free on this page</span>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); load(); }} className="flex gap-2"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or email…" className="min-w-0 flex-1 rounded-xl border border-line bg-card px-3 py-2 text-sm" aria-label="Search users" /><button className="rounded-xl bg-gradient-to-r from-[#16B9FF] to-[#00D6B2] px-4 py-2 text-sm font-semibold text-[#07111F]">Search</button></form>
      {error && <p className="text-sm text-red-400">{error}</p>}
      {loading ? <p className="text-muted">Loading users…</p> : users.length === 0 ? <p className="text-muted">No users found.</p> : (
      <div className="overflow-x-auto rounded-2xl border border-line bg-card"><table className="w-full min-w-[640px] text-sm"><thead><tr className="text-left text-muted"><th className="px-4 py-3">Name</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Plan</th><th className="px-4 py-3">Joined</th><th className="px-4 py-3">Actions</th></tr></thead><tbody>{users.map((u) => (<tr key={u.id} className="border-t border-line"><td className="px-4 py-3 font-semibold">{u.name || "—"}</td><td className="px-4 py-3 text-muted">{u.email}</td><td className="px-4 py-3">{u.subscription ? `${u.subscription.planName || ""} · ${u.subscription.status}` : "Free"}</td><td className="px-4 py-3 text-muted">{String(u.createdAt || "").slice(0, 10)}</td><td className="px-4 py-3"><div className="flex flex-wrap gap-2"><button onClick={() => openDetail(u.id)} className="rounded-lg border border-line px-2.5 py-1 text-xs">View</button>{u.subscription?.status === "active" ? <button onClick={() => revoke(u.id)} className="rounded-lg border border-line px-2.5 py-1 text-xs">Revoke Premium</button> : <button onClick={() => setGrantFor(grantFor === u.id ? null : u.id)} className="rounded-lg bg-gradient-to-r from-[#16B9FF] to-[#00D6B2] px-2.5 py-1 text-xs font-semibold text-[#07111F]">Grant Premium</button>}</div>{grantFor === u.id && (<div className="mt-2 flex flex-wrap gap-2"><select value={grantPlanId} onChange={(e) => setGrantPlanId(e.target.value)} className="rounded-lg border border-line bg-page px-2 py-1 text-xs"><option value="">Select plan</option>{plans.map((p) => (<option key={p.id} value={p.id}>{p.name}</option>))}</select><input type="number" value={grantDays} onChange={(e) => setGrantDays(Number(e.target.value))} min={1} className="w-20 rounded-lg border border-line bg-page px-2 py-1 text-xs" aria-label="Days" /><button disabled={!grantPlanId} onClick={() => grant(u.id)} className="rounded-lg bg-gradient-to-r from-[#16B9FF] to-[#00D6B2] px-2.5 py-1 text-xs font-semibold text-[#07111F] disabled:opacity-50">Confirm grant</button></div>)}</td></tr>))}</tbody></table></div>)}
      <p className="text-xs text-muted">Page {page} · {total} users matching this search.</p>
      {detail !== null || detailLoading ? (
      <div className="fixed inset-0 z-50" role="dialog" aria-label="User detail"><div className="absolute inset-0 bg-black/60" onClick={() => setDetail(null)} /><aside className="absolute right-0 top-0 h-full w-full max-w-md overflow-y-auto border-l border-line bg-card p-5"><div className="flex items-start justify-between"><h2 className="text-lg font-bold">User detail</h2><button onClick={() => setDetail(null)} className="text-muted">✕</button></div>{detailLoading ? <p className="mt-4 text-sm text-muted">Loading…</p> : detail ? (<div className="mt-4 space-y-4 text-sm"><div><p className="text-muted">Name</p><p className="font-semibold">{String(detail.name || "—")}</p><p className="text-muted">Email</p><p>{String(detail.email || "—")}</p><p className="text-muted">Joined</p><p>{String(detail.createdAt || "").slice(0, 10)}</p><p className="text-muted">ID</p><p className="break-all">{String(detail.id || "")}</p></div><div><h3 className="font-semibold">Subscription</h3>{(detail.subscription as Record<string, unknown> | null) ? (<p className="text-muted">{String((detail.subscription as Record<string, unknown>).planName || "")} · {String((detail.subscription as Record<string, unknown>).status || "")} · {String((detail.subscription as Record<string, unknown>).period || "")} · ends {String((detail.subscription as Record<string, unknown>).currentPeriodEnd || "").slice(0, 10)}</p>) : <p className="text-muted">Free — no active subscription.</p>}</div>{Array.isArray(detail.subscriptions) && (detail.subscriptions as unknown[]).length > 0 && (<div><h3 className="font-semibold">Subscriptions</h3><ul className="mt-1 space-y-1 text-muted">{(detail.subscriptions as Record<string, unknown>[]).map((s, i) => (<li key={i}>{String(s.planName || "")} · {String(s.status || "")}</li>))}</ul></div>)}<div><h3 className="font-semibold">Invoices</h3>{detailInvoices.length === 0 ? <p className="text-muted">No invoices for this user in the invoices list.</p> : (<ul className="mt-1 space-y-1 text-muted">{detailInvoices.map((i) => (<li key={String(i.id)}>{money(Number(i.amountCents || 0))} · {String(i.status || "")} · {String(i.createdAt || "").slice(0, 10)}</li>))}</ul>)}</div>{Array.isArray(detail.deviceKeys) && (detail.deviceKeys as unknown[]).length > 0 && (<div><h3 className="font-semibold">Device keys</h3><ul className="mt-1 space-y-1 text-muted">{(detail.deviceKeys as Record<string, unknown>[]).map((k, i) => (<li key={i}>{String(k.fingerprint || k.id || `key ${i + 1}`)}</li>))}</ul></div>)}</div>) : null}</aside></div>) : null}
    </div>
  );
}

export default function UsersPage(){ return (<Suspense fallback={<div className="p-6 text-muted">Loading users…</div>}><AdminUsersPage /></Suspense>); }
