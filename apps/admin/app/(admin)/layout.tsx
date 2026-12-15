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
  { href: "/", label: "Dashboard", icon: "dashboard" },
  { href: "/users", label: "Users", icon: "users" },
  { href: "/servers", label: "VPN Servers", icon: "servers" },
  { href: "/plans", label: "Subscriptions", icon: "subscriptions" },
  { href: "/invoices", label: "Payments", icon: "payments" },
  { href: "/analytics", label: "Analytics", icon: "analytics" },
  { href: "/reports", label: "Reports", icon: "reports" },
  { href: "/tickets", label: "Support Tickets", icon: "tickets" },
  { href: "/coupons", label: "Promotions", icon: "promotions" },
  { href: "/notifications", label: "Notifications", icon: "notifications" },
  { href: "/security", label: "Security", icon: "security" },
  { href: "/roles", label: "Admin Roles", icon: "roles" },
  { href: "/settings", label: "Settings", icon: "settings" },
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
/* AegisCore reference: outline SVG icons for the sidebar (stroke = currentColor). */
function NavIcon({ icon, className }: { icon: string; className?: string }) {
  const paths: Record<string, React.ReactNode> = {
    dashboard: (<><path d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" /></>),
    users: (<path d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />),
    servers: (<><rect x="3" y="4" width="18" height="6" rx="1.5" /><rect x="3" y="14" width="18" height="6" rx="1.5" /><path d="M7 7h.01M7 17h.01" /></>),
    subscriptions: (<><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 10h18M7 15h4" /></>),
    payments: (<><rect x="3" y="6" width="18" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /><path d="M6 9.5h.01M18 14.5h.01" /></>),
    analytics: (<><path d="M3 3v16a2 2 0 002 2h16" /><path d="M8 17v-5M13 17V7M18 17v-8" /></>),
    reports: (<><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" /><path d="M14 2v6h6M9 12h6M9 16h6" /></>),
    tickets: (<><path d="M3 9V7a2 2 0 012-2h14a2 2 0 012 2v2a2 2 0 000 4v2a2 2 0 01-2 2H5a2 2 0 01-2-2v-2a2 2 0 000-4z" /><path d="M13 5v2M13 11v2M13 17v2" /></>),
    promotions: (<><path d="M20.59 13.41l-7.17 7.17a2 2 0 01-2.83 0L2 12V2h10l8.59 8.59a2 2 0 010 2.82z" /><path d="M7 7h.01" /></>),
    notifications: (<path d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0" />),
    security: (<path d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.633 0-7.043-1.19-9.75-3.264z" />),
    roles: (<><circle cx="7.5" cy="15.5" r="4.5" /><path d="M11 12l9-9M17 4l3 3M14 7l3 3" /></>),
    settings: (<><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09a1.65 1.65 0 00-1-1.51 1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 110-4h.09a1.65 1.65 0 001.51-1 1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06a1.65 1.65 0 001.82.33 1.65 1.65 0 001-1.51V3a2 2 0 114 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82 1.65 1.65 0 001.51 1H21a2 2 0 110 4h-.09a1.65 1.65 0 00-1.51 1z" /></>),
  };
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[icon] ?? paths.dashboard}
    </svg>
  );
}
function Shell({ children }: { children: React.ReactNode }) {
  const { admin, logout } = useAdminAuth();
  const pathname = usePathname();
  const router = useRouter();
  const { range, setRange, customStart, setCustomStart, customEnd, setCustomEnd, label } = useDateRange();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");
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
    try {
      const saved = window.localStorage.getItem("biku-admin-theme");
      if (saved === "dark" || saved === "light") {
        setTheme(saved);
        document.documentElement.dataset.theme = saved;
      }
    } catch { /* theme stays light by default */ }
  }, []);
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
  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try { window.localStorage.setItem("biku-admin-theme", next); } catch { /* ignore */ }
  };
  const renderSidebar = (isCollapsed: boolean, showClose: boolean) => (
    <>
      <div className="flex items-center gap-3 px-4 pb-4 pt-5">
        <Link href="/" onClick={() => setMobileOpen(false)} className="flex min-w-0 flex-1 items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#2563EB] shadow-md shadow-blue-900/40">
            <img src="/biku-logo.png" alt="Biku" className="h-7 w-7 object-contain" />
          </span>
          {!isCollapsed && (<span className="min-w-0"><span className="block text-[19px] font-extrabold leading-5 text-white">Biku</span><span className="mt-1 block text-[10px] font-semibold uppercase tracking-[0.22em] text-[#60A5FA]">VPN Enterprise</span></span>)}
        </Link>
        {showClose && (<button onClick={() => setMobileOpen(false)} aria-label="Close menu" className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white">✕</button>)}
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3">
        {!isCollapsed && (<p className="px-3 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Menu</p>)}
        {visibleNav.map((item) => {
          const active = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
          return (
            <Link key={item.href} href={item.href} title={item.label} onClick={() => setMobileOpen(false)} className={active ? "flex items-center gap-3 rounded-full bg-[#2563EB] px-3 py-2.5 text-sm font-semibold text-white shadow-sm" : "flex items-center gap-3 rounded-full px-3 py-2.5 text-sm font-medium text-[#94A3B8] hover:bg-white/5 hover:text-white"}>
              <NavIcon icon={item.icon} className="h-5 w-5 shrink-0" />
              {!isCollapsed && <span>{item.label}</span>}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-3 rounded-2xl bg-[#141F38] p-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#2563EB] text-sm font-bold text-white">{(admin?.name || admin?.email || "A").slice(0, 1).toUpperCase()}</div>
          {!isCollapsed && (<div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-white">{admin?.name || admin?.email || "Admin"}</p>
            <p className="text-xs font-semibold text-[#4ADE80]">{roleLabel(admin?.role)}</p>
          </div>)}
          <button onClick={() => setShowLogout(true)} title="Log out" aria-label="Log out" className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 12H3m0 0l3-3m-3 3l3 3" /><path d="M11 3h4a2 2 0 012 2v4m0 6v4a2 2 0 01-2 2h-4" /></svg>
          </button>
        </div>
      </div>
    </>
  );
  return (
    <div className="flex min-h-screen bg-page text-ink">
      <aside className={`${collapsed ? "w-[76px]" : "w-[260px]"} sticky top-0 hidden h-screen shrink-0 flex-col border-r border-[#0B1220] bg-[#0B1220] transition-all lg:flex`}>
        {renderSidebar(collapsed, false)}
      </aside>
      {mobileOpen && (<div className="fixed inset-0 z-50 lg:hidden"><div className="absolute inset-0 bg-slate-900/60" onClick={() => setMobileOpen(false)} /><aside className="absolute inset-y-0 left-0 flex w-[268px] flex-col overflow-y-auto bg-[#0B1220] shadow-2xl">{renderSidebar(false, true)}</aside></div>)}
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-40 flex flex-wrap items-center gap-2 border-b border-line bg-card px-3 py-3 sm:gap-3 sm:px-4">
          <button onClick={() => setMobileOpen(true)} aria-label="Open menu" className="rounded-lg border border-line bg-card p-2 text-slate-600 hover:bg-slate-100 lg:hidden">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
          </button>
          <button onClick={() => setCollapsed((v) => !v)} title={collapsed ? "Expand sidebar" : "Collapse sidebar"} className="hidden rounded-lg border border-line bg-card px-2.5 py-1.5 text-muted lg:block">{collapsed ? "▶" : "◀"}</button>
          <form onSubmit={submitSearch} className="min-w-[180px] flex-1 max-w-md">
            <div className="relative">
              <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.35-4.35" /></svg>
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search users by name or email…" className="w-full rounded-full border border-line bg-page py-2 pl-9 pr-3 text-sm text-ink placeholder:text-muted" aria-label="Search users" />
            </div>
          </form>
          <div className="relative ml-auto">
            <button onClick={() => setShowRange((v) => !v)} className="flex items-center gap-2 rounded-full border border-line bg-card px-3 py-2 text-sm font-medium text-ink" aria-label="Date range">
              <svg className="h-4 w-4 text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></svg>
              {label}
            </button>
            {showRange && (<div className="absolute right-0 mt-2 w-64 rounded-2xl border border-line bg-card p-3 shadow-xl">
              {RANGES.map((r) => (<button key={r.key} onClick={() => { setRange(r.key); if (r.key !== "custom") setShowRange(false); }} className={range === r.key ? "block w-full rounded-lg bg-[#2563EB] px-3 py-2 text-left text-sm font-semibold text-white" : "block w-full rounded-lg px-3 py-2 text-left text-sm text-muted hover:bg-selected hover:text-ink"}>{r.label}</button>))}
              {range === "custom" && (<div className="mt-2 space-y-2 text-sm"><label className="block text-muted">Start <input type="date" value={customStart} max={customEnd} onChange={(e) => setCustomStart(e.target.value)} className="w-full rounded-lg border border-line bg-page px-2 py-1.5 text-ink" /></label><label className="block text-muted">End <input type="date" value={customEnd} min={customStart} onChange={(e) => setCustomEnd(e.target.value)} className="w-full rounded-lg border border-line bg-page px-2 py-1.5 text-ink" /></label><button onClick={() => setShowRange(false)} className="w-full rounded-lg bg-[#2563EB] px-3 py-2 font-semibold text-white">Apply range</button></div>)}
            </div>)}
          </div>
          <button onClick={toggleTheme} title={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"} aria-label="Toggle theme" className="rounded-full border border-line bg-card p-2 text-slate-600 hover:bg-slate-100">
            {theme === "dark" ? (<svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" /></svg>) : (<svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" /></svg>)}
          </button>
          <button onClick={openBell} title="Notifications" aria-label="Notifications" className="relative rounded-full border border-line bg-card p-2 text-slate-600 hover:bg-slate-100">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0" /></svg>
            <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#DC2626] ring-2 ring-white" />
          </button>
          <button onClick={() => setShowHelp(true)} title="Help" aria-label="Help" className="rounded-full border border-line bg-card p-2 text-slate-600 hover:bg-slate-100">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M9.09 9a3 3 0 015.83 1c0 2-3 3-3 3" /><path d="M12 17h.01" /></svg>
          </button>
        </header>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#BFDBFE] bg-[#DBEAFE] px-4 py-2.5 text-xs text-[#1E40AF]">
          <span><strong className="font-bold">Live production data — </strong>Privacy-preserving operational metrics only (no user browsing traffic).</span>
          <span>Active Role: <span className="font-semibold text-[#15803D]">{roleLabel(admin?.role)}</span></span>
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
      {showLogout && (<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setShowLogout(false)}><div className="w-full max-w-sm rounded-2xl border border-line bg-card p-4" onClick={(e) => e.stopPropagation()}><h2 className="font-bold">End Admin Session?</h2><p className="mt-1 text-sm text-muted">You will be signed out of the Biku admin console.</p><div className="mt-4 flex gap-2"><button onClick={() => setShowLogout(false)} className="flex-1 rounded-xl border border-line px-3 py-2">Cancel</button><button onClick={() => { setShowLogout(false); logout(); toast("Signed out"); }} className="flex-1 rounded-xl bg-[#DC2626] px-3 py-2 font-semibold text-white hover:bg-[#B91C1C]">Logout</button></div></div></div>)}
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
