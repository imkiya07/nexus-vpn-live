"use client";

import { useState } from "react";
import Link from "next/link";
import { Wordmark, PrimaryButton } from "./ui";
import { useAuth } from "@/context/AuthContext";

const LINKS = [
  { label: "Features", href: "/#features" },
  { label: "Network", href: "/#network" },
  { label: "Pricing", href: "/pricing" },
  { label: "Support", href: "/#support" },
];

export function MarketingNav() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  return (
    <header className="mx-auto flex w-full max-w-7xl items-center justify-between px-6 py-4">
      <Link href="/" aria-label="NEXUS VPN home">
        <Wordmark />
      </Link>
      <nav className="hidden items-center gap-6 md:flex">
        {LINKS.map((l) => (
          <Link key={l.label} href={l.href} className="text-muted hover:text-ink">
            {l.label}
          </Link>
        ))}
      </nav>
      <div className="hidden items-center gap-4 md:flex">
        {user ? (
          <Link href="/portal" className="text-muted hover:text-ink">
            {user.name}
          </Link>
        ) : (
          <Link href="/login" className="text-muted hover:text-ink">
            Log in
          </Link>
        )}
        <PrimaryButton href={user ? "/portal" : "/signup"}>
          Get protected
        </PrimaryButton>
      </div>
      <button
        className="text-xl text-ink md:hidden"
        onClick={() => setOpen((v) => !v)}
        aria-label="Toggle menu"
      >
        ☰
      </button>
      {open && (
        <div className="absolute inset-x-4 top-16 z-20 rounded-[14px] bg-card p-4 md:hidden">
          <div className="flex flex-col gap-3">
            {LINKS.map((l) => (
              <Link
                key={l.label}
                href={l.href}
                className="text-muted"
                onClick={() => setOpen(false)}
              >
                {l.label}
              </Link>
            ))}
            <Link href={user ? "/portal" : "/login"} className="text-muted">
              {user ? "Portal" : "Log in"}
            </Link>
            <PrimaryButton href={user ? "/portal" : "/signup"}>
              Get protected
            </PrimaryButton>
          </div>
        </div>
      )}
    </header>
  );
}

export function MarketingFooter({ brandName }: { brandName?: string }) {
  return (
    <footer className="mx-auto flex w-full max-w-7xl flex-col items-start justify-between gap-3 px-6 py-8 text-muted sm:flex-row sm:items-center">
      <span className="text-[18px] font-bold text-ink">
        ◈ {brandName ?? "NEXUS VPN"}
      </span>
      <span>Privacy for a world without borders.</span>
      <nav className="flex gap-2">
        <Link href="/pricing" className="hover:text-ink">Product</Link>
        <span>·</span>
        <Link href="/pricing" className="hover:text-ink">Pricing</Link>
        <span>·</span>
        <Link href="/privacy" className="hover:text-ink">Privacy</Link>
        <span>·</span>
        <Link href="/terms" className="hover:text-ink">Terms</Link>
        <span>·</span>
        <Link href="/#support" className="hover:text-ink">Support</Link>
      </nav>
      <span>© 2026 {brandName ?? "NEXUS VPN"}</span>
    </footer>
  );
}
