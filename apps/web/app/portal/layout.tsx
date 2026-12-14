"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Wordmark, Loading } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";

const GROUPS: { label: string; items: { label: string; href: string }[] }[] = [
  {
    label: "WORKSPACE",
    items: [
      { label: "Overview", href: "/portal" },
      { label: "VPN servers", href: "/portal/servers" },
      { label: "My devices", href: "/portal/devices" },
      { label: "Downloads", href: "/portal/servers" },
    ],
  },
  {
    label: "ACCOUNT",
    items: [
      { label: "Subscription", href: "/portal/billing" },
      { label: "Billing & invoices", href: "/portal/billing" },
      { label: "Security settings", href: "/portal/devices" },
      { label: "Support", href: "/portal/support" },
    ],
  },
];

export default function PortalLayout({ children }: { children: ReactNode }) {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-page">
        <Loading />
      </div>
    );
  }
  if (!user) {
    if (typeof window !== "undefined") router.replace("/login");
    return (
      <div className="flex min-h-screen items-center justify-center bg-page">
        <Loading label="Redirecting to log in…" />
      </div>
    );
  }

  const nav = (onNavigate?: () => void) => (
    <nav className="flex flex-col gap-6">
      {GROUPS.map((g) => (
        <div key={g.label}>
          <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-wide text-muted">
            {g.label}
          </p>
          <div className="flex flex-col gap-1">
            {g.items.map((item) => {
              const active =
                item.href === "/portal"
                  ? pathname === "/portal"
                  : pathname.startsWith(item.href) && item.href !== "/portal";
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={onNavigate}
                  className={`rounded-[14px] px-3 py-2 ${
                    active ? "bg-selected font-bold text-ink" : "text-muted hover:text-ink"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-page">
      <header className="flex items-center justify-between px-6 py-4">
        <div className="flex items-center gap-3">
          <Link href="/">
            <Wordmark />
          </Link>
          <span className="hidden text-[10px] font-bold uppercase tracking-wide text-cyan sm:inline">
            CUSTOMER PORTAL
          </span>
        </div>
        <div className="flex items-center gap-4">
          <Link href="/#support" className="hidden text-muted hover:text-ink sm:inline">
            Help center
          </Link>
          <span className="text-muted">{user.name}</span>
          <button
            onClick={() => {
              logout();
              router.push("/");
            }}
            className="text-muted hover:text-ink"
          >
            Log out
          </button>
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-7xl gap-[18px] px-6 pb-10">
        <aside className="hidden w-[236px] shrink-0 rounded-[14px] bg-card p-4 lg:block">
          {nav()}
        </aside>
        <main className="min-w-0 flex-1">{children}</main>
      </div>
      {/* Mobile / tablet bottom navigation (per tablet design) */}
      <nav className="fixed inset-x-0 bottom-0 z-10 flex justify-around border-t border-secondary-btn bg-card px-2 py-2 lg:hidden">
        {[
          { label: "Overview", href: "/portal" },
          { label: "VPN servers", href: "/portal/servers" },
          { label: "Devices", href: "/portal/devices" },
          { label: "Billing", href: "/portal/billing" },
            { label: "Support", href: "/portal/support" },
        ].map((item) => (
          <Link
            key={item.label}
            href={item.href}
            className={`rounded-[14px] px-3 py-2 text-[12px] ${
              pathname === item.href
                ? "bg-selected font-bold text-ink"
                : "text-muted"
            }`}
          >
            {item.label}
          </Link>
        ))}
      </nav>
      <div className="h-16 lg:hidden" />
    </div>
  );
}
