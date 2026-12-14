"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api, flagEmoji, formatDate } from "@/lib/api";
import type { Invoice, PortalOverview, PortalServer, Announcement } from "@/lib/types";
import {
  Card,
  ErrorBox,
  Loading,
  Pill,
  PrimaryButton,
  SecondaryButton,
  StatusPillForSubscription,
} from "@/components/ui";

function greeting(name: string): string {
  const h = new Date().getHours();
  const part = h < 12 ? "morning" : h < 18 ? "afternoon" : "evening";
  return `Good ${part}, ${name.split(" ")[0]}`;
}

export default function PortalOverviewPage() {
  const [overview, setOverview] = useState<PortalOverview | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [servers, setServers] = useState<PortalServer[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    Promise.all([
      api.portalOverview(),
      api.portalInvoices().catch(() => [] as Invoice[]),
      api.portalServers().catch(() => [] as PortalServer[]),
    ])
      .then(([ov, inv, srv]) => {
        setOverview(ov);
        setInvoices(inv);
        setServers(srv);
      })
      .catch(() => setError("Could not load your account. Please try again."));
  }, []);
  useEffect(() => {
    api.announcements().then(setAnnouncements).catch(() => setAnnouncements([]));
  }, []);

  const quick = useMemo(() => {
    const list = query
      ? servers.filter((s) =>
          `${s.country} ${s.city} ${s.name}`
            .toLowerCase()
            .includes(query.toLowerCase()),
        )
      : servers;
    return list.slice(0, 5);
  }, [servers, query]);

  if (error) return <ErrorBox message={error} />;
  if (!overview) return <Loading label="Loading your account…" />;

  const sub = overview.subscription;
  const isPremium =
    sub && (sub.status === "active" || sub.status === "trialing") && sub.tier === "premium";

  return (
    <div className="flex flex-col gap-[18px]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-bold">{greeting(overview.user.name)}</h1>
          <p className="mt-1 text-muted">
            Your digital life is protected. Here&apos;s your account at a glance.
          </p>
        </div>
        {StatusPillForSubscription(isPremium ? sub?.status : null)}
      </div>

      <div className="grid gap-[18px] sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <p className="text-[11px] font-bold uppercase text-muted">PLAN</p>
          <p className="mt-2 text-[25px] font-bold">
            {sub ? sub.planName : "Free"}
          </p>
          <p className="text-muted">
            {sub?.currentPeriodEnd
              ? `${sub.cancelAtPeriodEnd ? "Ends" : "Renews"} ${formatDate(sub.currentPeriodEnd)}`
              : "No paid subscription"}
          </p>
        </Card>
        <Card>
          <p className="text-[11px] font-bold uppercase text-muted">DEVICES</p>
          <p className="mt-2 text-[25px] font-bold">{overview.deviceKeyCount}</p>
          <p className="text-muted">Device keys created</p>
        </Card>
        <Card>
          <p className="text-[11px] font-bold uppercase text-muted">SERVERS</p>
          <p className="mt-2 text-[25px] font-bold">{servers.length}</p>
          <p className="text-muted">
            {servers.filter((s) => s.accessible).length} accessible on your plan
          </p>
        </Card>
        <Card>
          <p className="text-[11px] font-bold uppercase text-muted">SECURITY</p>
          <p className="mt-2 text-[25px] font-bold">Protected</p>
          <p className="text-muted">AES-256 encryption</p>
        </Card>
      </div>

      <div className="grid gap-[18px] xl:grid-cols-2">
        <Card elevated>
          <div className="flex items-center justify-between">
            <h2 className="text-[17px] font-bold">Secure connection</h2>
            <Pill>{isPremium ? "PREMIUM" : "FREE TIER"}</Pill>
          </div>
          <p className="mt-3 text-muted">
            {isPremium
              ? "Your Premium plan unlocks every location at full speed."
              : "Your Free plan includes free-tier locations. Upgrade for the full network."}
          </p>
          <p className="mt-2 text-muted">
            Your real IP is hidden · Kill switch enabled in the app
          </p>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <SecondaryButton href="/portal/servers">Disconnect</SecondaryButton>
            <PrimaryButton href="/portal/servers">Change location</PrimaryButton>
          </div>
        </Card>


      <Card className="p-5">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-semibold">Announcements</h2>
          <Link href="/portal/support" className="ml-auto text-sm underline">Support</Link>
        </div>
        {announcements.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No announcements right now.</p>
        ) : (
          <div className="mt-3 space-y-3">
            {announcements.map((a) => (
              <div key={a.id} className="rounded-xl border border-line p-3">
                <div className="font-medium">{a.title}</div>
                <p className="mt-1 text-sm text-muted">{a.body}</p>
                <p className="mt-1 text-xs text-muted">{new Date(a.sentAt ?? a.createdAt).toLocaleDateString()}</p>
              </div>
            ))}
          </div>
        )}
      </Card>
        <Card>
          <h2 className="text-[17px] font-bold">Find your next location</h2>
          <p className="mt-1 text-muted">
            Search {servers.length} servers on the live network.
          </p>
          <input
            className="mt-4 h-10 w-full rounded-[14px] border border-secondary-btn bg-page px-3 text-ink placeholder:text-muted"
            placeholder="Search country or city…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <ul className="mt-4 flex flex-col gap-2">
            {quick.map((s) => (
              <li key={s.id} className="flex items-center justify-between">
                <span>
                  {flagEmoji(s.countryCode)} {s.country} · {s.city}
                </span>
                <span className="text-muted">
                  {s.accessible ? `${s.loadPercent}% load` : "Premium"}
                </span>
              </li>
            ))}
            {quick.length === 0 && (
              <li className="text-muted">No servers match your search.</li>
            )}
          </ul>
          <Link
            href="/portal/servers"
            className="mt-4 inline-block font-bold text-cyan hover:underline"
          >
            Browse all servers →
          </Link>
        </Card>
      </div>

      <div className="grid gap-[18px] xl:grid-cols-2">
        <Card>
          <h2 className="text-[17px] font-bold">
            {sub ? `Your ${sub.planName} plan` : "Your Free plan"}
          </h2>
          {sub ? (
            <>
              <p className="mt-2 text-muted">
                Status {sub.status} · period {String(sub.period).replace("_", "-")}
              </p>
              <p className="text-muted">
                Next payment · {formatDate(sub.currentPeriodEnd)}
                {sub.cancelAtPeriodEnd ? " · cancels at period end" : ""}
              </p>
            </>
          ) : (
            <p className="mt-2 text-muted">
              You are on the Free plan. Upgrade to unlock every server.
            </p>
          )}
          <div className="mt-4">
            <SecondaryButton href="/portal/billing">
              Manage subscription
            </SecondaryButton>
          </div>
        </Card>

        <Card>
          <h2 className="text-[17px] font-bold">Recent activity</h2>
          {invoices.length === 0 ? (
            <p className="mt-3 text-muted">
              No invoices yet. Your billing history will appear here.
            </p>
          ) : (
            <table className="mt-3 w-full text-left">
              <thead>
                <tr className="text-[11px] font-bold uppercase text-muted">
                  <th className="py-2">ACTIVITY</th>
                  <th className="py-2">DATE</th>
                  <th className="py-2">STATUS</th>
                </tr>
              </thead>
              <tbody>
                {invoices.slice(0, 3).map((inv) => (
                  <tr key={inv.id} className="border-t border-secondary-btn">
                    <td className="py-2">
                      {inv.description || `Invoice ${inv.number}`}
                    </td>
                    <td className="py-2 text-muted">{formatDate(inv.createdAt)}</td>
                    <td className="py-2">
                      {inv.status === "paid" ? (
                        <span className="font-bold text-success">PAID</span>
                      ) : (
                        <span className="font-bold uppercase">{inv.status}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>
    </div>
  );
}
