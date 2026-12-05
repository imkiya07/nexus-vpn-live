"use client";

import { useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import { MarketingNav, MarketingFooter } from "@/components/MarketingChrome";

export function LegalShell({
  title,
  children,
}: {
  title: string;
  children: (ctx: { brand: string; email: string | null }) => ReactNode;
}) {
  const [brand, setBrand] = useState("NEXUS VPN");
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    api
      .getSite()
      .then((s) => {
        setBrand(s.brandName || "NEXUS VPN");
        setEmail(s.supportEmail || null);
      })
      .catch(() => undefined);
  }, []);

  return (
    <div className="min-h-screen bg-page">
      <MarketingNav />
      <main className="mx-auto w-full max-w-3xl px-6 py-10">
        <h1 className="text-[26px] font-bold">{title}</h1>
        <div className="legal mt-6 flex flex-col gap-5 text-muted [&_h2]:text-[17px] [&_h2]:font-bold [&_h2]:text-ink">
          {children({ brand, email })}
        </div>
      </main>
      <MarketingFooter brandName={brand} />
    </div>
  );
}

export function ContactLine({ email }: { email: string | null }) {
  if (!email) return <>through the support section of our website</>;
  return (
    <a href={`mailto:${email}`} className="text-cyan hover:underline">
      {email}
    </a>
  );
}
