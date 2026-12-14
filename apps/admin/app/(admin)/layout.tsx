"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAdminAuth } from "@/context/AdminAuthContext";
import { DateRangeProvider, useDateRange, type RangeKey } from "@/context/DateRangeContext";
import Toasts from "@/components/Toasts";
import { toast } from "@/lib/toast";
import { api } from "@/lib/api";
import type { AuditLog } from "@/lib/types";
const NAV = [
  { href: "/", label: "Dashboard", icon: "◆" },
  { href: "/users", label: "Users", icon: "👥" },
  { href: "/servers", label: "VPN Servers", icon: "🖥" },
  { href: "/plans", label: "Subscriptions", icon: "▦" },
  { href: "/invoices", label: "Payments", icon: "🧾" },
  { href: "/analytics", label: "Analytics", icon: "📈" },
  { href: "/reports", label: "Reports", icon: "📄" },
  { href: "/tickets", label: "Support Tickets", icon: "🎟" },
  { href: "/coupons", label: "Promotions", icon: "🎟" },
  { href: "/notifications", label: "Notifications", icon: "🔔" },
  { href: "/security", label: "Security", icon: "🛡" },
  { href: "/roles", label: "Admin Roles", icon: "🔑" },
  { href: "/settings", label: "Settings", icon: "⚙" },
];
const RANGES: { key: RangeKey; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "7d", label: "Last 7 Days" },
  { key: "30d", label: "Last 30 Days" },
  { key: "90d", label: "Last 90 Days" },
  { key: "custom", label: "Custom Range" },
];
export function roleLabel(role?: string) { return role === "admin"
    ? "Super Admin"
    : role === "finance"
      ? "Finance"
      : role === "server_manager"
        ? "Server Manager"
        : role === "analyst"
          ? "Analyst"
          : "Support"; }
function Shell({ children }: { children: React.ReactNode }) {
  const { admin, logout } = useAdminAuth();
  const pathname = usePathname();
  const router = useRouter();
  const { range, setRange, customStart, setCustomStart, customEnd, setCustomEnd, label } = useDateRange();
  const [collapsed, setCollapsed] = useState(false);
  const [query, setQuery] = useState("");
  const [showRange, setShowRange] = useState(false);
  const [showBell, setShowBell] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showLogout, setShowLogout] = useState(false);
  const [notes, setNotes] = useState<AuditLog[]>([]);
  const [notesLoading, setNotesLoading] = useState(false);
  const [previewRole, setPreviewRole] = useState<string | null>(null);
  const [permLevels, setPermLevels] = useState<Record<string, string> | null>(null);
  useEffect(() => {
    const read = () => setPreviewRole(window.localStorage.getItem("biku-role-preview"));
    read();
    window.addEventListener("biku-role-preview", read);
    api
      .adminRolePermissions()
      .then((m) => {
        const levels: Record<string, string> = {};
        for (const perm of m.permissions) levels[`${perm.role}:${perm.module}`] = perm.level;
        setPermLevels(levels);
      })
      .catch(() => setPermLevels(null));
    return () => window.removeEventListener("biku-role-preview", read);
  }, []);
  const NAV_MODULE: Record<string, string> = {
    "/users": "users",
    "/servers": "servers",
    "/plans": "payments",
    "/invoices": "payments",
    "/tickets": "users",
    "/coupons": "payments",
    "/notifications": "users",
    "/security": "security",
    "/settings": "settings",
  };
  const visibleNav = NAV.filter((item) => {
    if (!previewRole || !permLevels) return true;
    const mod = NAV_MODULE[item.href];
    if (!mod) return true;
    return permLevels[`${previewRole}:${mod}`] !== "none";
  });
  const openBell = async () => {
    setShowBell(true); setNotesLoading(true);
    try { const l = await api.adminAuditLogs(); setNotes(Array.isArray(l) ? l.slice(0, 15) : []); } catch { setNotes([]); } finally { setNotesLoading(false); }
  };
  const submitSearch = (e: React.FormEvent) => { e.preventDefault(); router.push(`/users?q=${encodeURIComponent(query.trim())}`); };
  return (
    <div className="flex min-h-screen">
      <aside className={`${collapsed ? "w-[72px]" : "w-[260px]"} sticky top-0 hidden h-screen shrink-0 flex-col overflow-y-auto border-r border-line bg-card transition-all lg:flex`}>
        <Link href="/" className="flex items-center gap-2.5 px-4 pb-4 pt-5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-[#16B9FF] to-[#00D6B2] text-lg font-bold text-[#07111F]">B</span>
          {!collapsed && (<span className="text-lg font-bold">Biku <span className="text-primary">VPN</span></span>)}
        </Link>
        <nav className="flex-1 space-y-1 px-3">
          {visibleNav.map((item) => {
            const active = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
            return (
              <Link key={item.href} href={item.href} title={item.label} className={active ? "flex items-center gap-3 rounded-xl bg-selected px-3 py-2.5 text-sm font-semibold text-ink" : "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-muted hover:bg-selected hover:text-ink"}>
                <span className="w-5 text-center">{item.icon}</span>
                {!collapsed && <span>{item.label}</span>}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-line p-3">
          <div className="flex items-center gap-3 rounded-xl bg-selected px-3 py-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-r from-[#16B9FF] to-[#00D6B2] text-sm font-bold text-[#07111F]">{(admin?.name || admin?.email || "A").slice(0, 1).toUpperCase()}</div>
            {!collapsed && (<div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink">{admin?.name || admin?.email || "Admin"}</p>
              <p className="text-xs text-green-400">{roleLabel(admin?.role)}</p>
              <button onClick={() => setShowLogout(true)} className="mt-1 rounded-full border border-line px-2 py-0.5 text-[11px] text-muted hover:text-ink">Logout</button>
            </div>)}
          </div>
          {collapsed && (<button onClick={() => setShowLogout(true)} title="Logout" className="mt-2 w-full rounded-xl border border-line py-2 text-sm text-muted">⏻</button>)}
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-40 flex flex-wrap items-center gap-3 border-b border-line bg-page/95 px-4 py-3 backdrop-blur">
          <button onClick={() => setCollapsed((v) => !v)} title={collapsed ? "Expand sidebar" : "Collapse sidebar"} className="rounded-lg border border-line bg-card px-2.5 py-1.5 text-muted">{collapsed ? "▶" : "◀"}</button>
          <form onSubmit={submitSearch} className="min-w-[180px] flex-1 max-w-md">
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search users by name or email…" className="w-full rounded-xl border border-line bg-card px-3 py-2 text-sm text-ink placeholder:text-muted" aria-label="Search users" />
          </form>
          <div className="relative ml-auto">
            <button onClick={() => setShowRange((v) => !v)} className="rounded-xl border border-line bg-card px-3 py-2 text-sm text-ink" aria-label="Date range">📅 {label}</button>
            {showRange && (<div className="absolute right-0 mt-2 w-64 rounded-2xl border border-line bg-card p-3 shadow-xl">
              {RANGES.map((r) => (<button key={r.key} onClick={() => { setRange(r.key); if (r.key !== "custom") setShowRange(false); }} className={range === r.key ? "block w-full rounded-lg bg-gradient-to-r from-[#16B9FF] to-[#00D6B2] px-3 py-2 text-left text-sm font-semibold text-[#07111F]" : "block w-full rounded-lg px-3 py-2 text-left text-sm text-muted hover:bg-selected hover:text-ink"}>{r.label}</button>))}
              {range === "custom" && (<div className="mt-2 space-y-2 text-sm"><label className="block text-muted">Start <input type="date" value={customStart} max={customEnd} onChange={(e) => setCustomStart(e.target.value)} className="w-full rounded-lg border border-line bg-page px-2 py-1.5 text-ink" /></label><label className="block text-muted">End <input type="date" value={customEnd} min={customStart} onChange={(e) => setCustomEnd(e.target.value)} className="w-full rounded-lg border border-line bg-page px-2 py-1.5 text-ink" /></label><button onClick={() => setShowRange(false)} className="w-full rounded-lg bg-gradient-to-r from-[#16B9FF] to-[#00D6B2] px-3 py-2 font-semibold text-[#07111F]">Apply range</button></div>)}
            </div>)}
          </div>
          <button onClick={openBell} title="Notifications" aria-label="Notifications" className="relative rounded-xl border border-line bg-card px-3 py-2 text-muted">🔔</button>
          <button onClick={() => setShowHelp(true)} title="Help" aria-label="Help" className="rounded-xl border border-line bg-card px-3 py-2 text-muted">?</button>
        </header>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-card/60 px-4 py-2 text-xs text-muted">
          <span>Operational metrics only — Biku does not log user browsing activity.</span>
          <span>Active Role: <span className="font-semibold text-green-400">{roleLabel(admin?.role)}</span></span>
        </div>
        {previewRole ? (
          <div className="mx-4 mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-sm">
            <span>
              Previewing as {roleLabel(previewRole)} — preview only. Real permissions are still enforced server-side.
            </span>
            <button
              className="ml-auto underline"
              onClick={() => {
                window.localStorage.removeItem("biku-role-preview");
                window.dispatchEvent(new Event("biku-role-preview"));
              }}
            >
              Exit preview
            </button>
          </div>
        ) : null}
        <main className="mx-auto w-full max-w-[1500px]">{children}</main>
      </div>
      {showBell && (<div className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 p-4" onClick={() => setShowBell(false)}><div className="mt-16 w-full max-w-lg rounded-2xl border border-line bg-card p-4" onClick={(e) => e.stopPropagation()}><div className="flex items-center justify-between"><h2 className="font-bold">System notifications</h2><button onClick={() => setShowBell(false)} className="text-muted">✕</button></div><p className="text-xs text-muted">Latest audit-log entries.</p>{notesLoading ? <p className="mt-3 text-sm text-muted">Loading…</p> : notes.length === 0 ? <p className="mt-3 text-sm text-muted">No audit entries yet.</p> : (<ul className="mt-3 max-h-96 space-y-2 overflow-y-auto text-sm">{notes.map((n) => (<li key={String(n.id)} className="rounded-xl bg-selected px-3 py-2"><span className="font-semibold">{String(n.action || "")}</span> <span className="text-muted">— {String(n.adminEmail || "")}</span></li>))}</ul>)}</div></div>)}
      {showHelp && (<div className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 p-4" onClick={() => setShowHelp(false)}><div className="mt-16 w-full max-w-lg rounded-2xl border border-line bg-card p-4" onClick={(e) => e.stopPropagation()}><div className="flex items-center justify-between"><h2 className="font-bold">Help</h2><button onClick={() => setShowHelp(false)} className="text-muted">✕</button></div><div className="mt-3 space-y-2 text-sm text-muted"><p>Use the sidebar to open Dashboard, Users, VPN Servers, Subscriptions (plans), Payments (invoices), Analytics, Reports, Promotions (coupons), Security (audit logs), Admin Roles and Settings.</p><p>The date range in the top bar scopes the Dashboard, Analytics and Payments period metrics. Search in the top bar filters the Users list. The bell shows the latest audit-log entries.</p><p>Every number here comes from the live Biku API — no sample or simulated data is shown.</p></div></div></div>)}
      {showLogout && (<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setShowLogout(false)}><div className="w-full max-w-sm rounded-2xl border border-line bg-card p-4" onClick={(e) => e.stopPropagation()}><h2 className="font-bold">Log out?</h2><p className="mt-1 text-sm text-muted">You will be signed out of the Biku admin console.</p><div className="mt-4 flex gap-2"><button onClick={() => { setShowLogout(false); logout(); toast("Signed out"); }} className="flex-1 rounded-xl bg-gradient-to-r from-[#16B9FF] to-[#00D6B2] px-3 py-2 font-semibold text-[#07111F]">Log out</button><button onClick={() => setShowLogout(false)} className="flex-1 rounded-xl border border-line px-3 py-2">Cancel</button></div></div></div>)}
      <Toasts />
    </div>
  );
}
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { admin, loading } = useAdminAuth();
  const pathname = usePathname();
  const router = useRouter();
  useEffect(() => { if (!loading && !admin) router.replace("/login"); }, [admin, loading, router]);
  if (pathname === "/login" || pathname === "/setup") return <>{children}</>;
  if (loading || !admin) return <div className="flex min-h-screen items-center justify-center bg-page text-muted">Loading…</div>;
  return (<DateRangeProvider><Shell>{children}</Shell></DateRangeProvider>);
}
