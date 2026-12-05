"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Wordmark, Loading, Pill } from "@/components/ui";
import { useAdminAuth } from "@/context/AdminAuthContext";

const GROUPS: { label: string; items: { label: string; href: string }[] }[] = [
  { label: "OVERVIEW", items: [{ label: "Dashboard", href: "/admin" }] },
  {
    label: "CUSTOMERS",
    items: [
      { label: "Users", href: "/admin/users" },
      { label: "Subscriptions", href: "/admin/subscriptions" },
      { label: "Payments & invoices", href: "/admin/invoices" },
    ],
  },
  {
    label: "COMMERCE",
    items: [
      { label: "Plans & pricing", href: "/admin/plans" },
      { label: "Discounts & coupons", href: "/admin/coupons" },
    ],
  },
  {
    label: "INFRASTRUCTURE",
    items: [{ label: "VPN servers", href: "/admin/servers" }],
  },
  {
    label: "SYSTEM",
    items: [
      { label: "Audit logs", href: "/admin/audit" },
      { label: "Settings", href: "/admin/settings" },
    ],
  },
];

export default function AdminLayout({ children }: { children: ReactNode }) {
  const { admin, loading, logout } = useAdminAuth();
  const pathname = usePathname();
  const router = useRouter();
  const isAuthPage =
    pathname === "/admin/login" || pathname === "/admin/setup";

  if (isAuthPage) return <>{children}</>;

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-page">
        <Loading />
      </div>
    );
  }
  if (!admin) {
    if (typeof window !== "undefined") router.replace("/admin/login");
    return (
      <div className="flex min-h-screen items-center justify-center bg-page">
        <Loading label="Redirecting to admin log in…" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-page">
      <header className="flex items-center justify-between gap-4 px-6 py-4">
        <div className="flex items-center gap-3">
          <Link href="/admin">
            <Wordmark />
          </Link>
          <Pill tone="admin">ADMIN CONSOLE</Pill>
          <span className="hidden text-muted md:inline">Platform operations</span>
        </div>
        <div className="flex items-center gap-4">
          <Pill className="hidden md:inline-flex">SYSTEM HEALTHY</Pill>
          <span className="text-muted">
            {admin.name} · {admin.role === "admin" ? "Admin" : "Support"}
          </span>
          <button
            onClick={() => {
              logout();
              router.push("/admin/login");
            }}
            className="text-muted hover:text-ink"
          >
            Log out
          </button>
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-7xl gap-[18px] px-6 pb-10">
        <aside className="hidden w-[236px] shrink-0 rounded-[14px] bg-card p-4 lg:block">
          <nav className="flex flex-col gap-6">
            {GROUPS.map((g) => (
              <div key={g.label}>
                <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-wide text-muted">
                  {g.label}
                </p>
                <div className="flex flex-col gap-1">
                  {g.items.map((item) => {
                    const active =
                      item.href === "/admin"
                        ? pathname === "/admin"
                        : pathname.startsWith(item.href);
                    return (
                      <Link
                        key={item.label}
                        href={item.href}
                        className={`rounded-[14px] px-3 py-2 ${
                          active
                            ? "bg-selected font-bold text-ink"
                            : "text-muted hover:text-ink"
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
        </aside>
        <main className="min-w-0 flex-1">{children}</main>
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-10 flex justify-around overflow-x-auto border-t border-secondary-btn bg-card px-2 py-2 lg:hidden">
        {[
          { label: "Dashboard", href: "/admin" },
          { label: "Users", href: "/admin/users" },
          { label: "Plans", href: "/admin/plans" },
          { label: "Coupons", href: "/admin/coupons" },
          { label: "Servers", href: "/admin/servers" },
          { label: "Settings", href: "/admin/settings" },
        ].map((item) => (
          <Link
            key={item.label}
            href={item.href}
            className={`whitespace-nowrap rounded-[14px] px-3 py-2 text-[12px] ${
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
