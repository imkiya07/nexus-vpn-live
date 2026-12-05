"use client";

import { useEffect, useState } from "react";
import { api, formatDate } from "@/lib/api";
import type { AdminSubscription } from "@/lib/types";
import { EmptyState, ErrorBox, Loading, Pill } from "@/components/ui";

export default function AdminSubscriptionsPage() {
  const [subs, setSubs] = useState<AdminSubscription[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .adminSubscriptions()
      .then(setSubs)
      .catch(() => {
        setError("Could not load subscriptions.");
        setSubs([]);
      });
  }, []);

  return (
    <div className="flex flex-col gap-[18px]">
      <div>
        <h1 className="text-[26px] font-bold">Subscriptions</h1>
        <p className="mt-1 text-muted">All customer subscriptions, Stripe and admin-granted.</p>
      </div>
      {error && <ErrorBox message={error} />}
      {subs === null ? (
        <Loading label="Loading subscriptions…" />
      ) : subs.length === 0 ? (
        <EmptyState title="No subscriptions yet" />
      ) : (
        <div className="overflow-x-auto rounded-[14px] bg-card">
          <table className="w-full min-w-[720px] text-left">
            <thead>
              <tr className="text-[11px] font-bold uppercase text-muted">
                <th className="px-5 py-3">Customer</th>
                <th className="px-5 py-3">Plan</th>
                <th className="px-5 py-3">Period</th>
                <th className="px-5 py-3">Source</th>
                <th className="px-5 py-3">Period end</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {subs.map((s) => (
                <tr key={s.id} className="border-t border-secondary-btn">
                  <td className="px-5 py-3">
                    {s.userName ?? s.userEmail ?? s.userId ?? "—"}
                  </td>
                  <td className="px-5 py-3">{s.planName}</td>
                  <td className="px-5 py-3 text-muted">{String(s.period).replace("_", "-")}</td>
                  <td className="px-5 py-3 text-muted">{s.source ?? "—"}</td>
                  <td className="px-5 py-3 text-muted">{formatDate(s.currentPeriodEnd)}</td>
                  <td className="px-5 py-3">
                    {s.status === "active" || s.status === "trialing" ? (
                      <Pill>{s.status.toUpperCase()}</Pill>
                    ) : s.status === "past_due" ? (
                      <Pill tone="warning">PAST DUE</Pill>
                    ) : (
                      <Pill tone="neutral">{s.status.toUpperCase()}</Pill>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
