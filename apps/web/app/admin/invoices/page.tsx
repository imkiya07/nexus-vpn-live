"use client";

import { useEffect, useState } from "react";
import { api, formatDate, formatMoney } from "@/lib/api";
import type { Invoice } from "@/lib/types";
import { EmptyState, ErrorBox, Loading, Pill } from "@/components/ui";

export default function AdminInvoicesPage() {
  const [invoices, setInvoices] = useState<Invoice[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .adminInvoices()
      .then(setInvoices)
      .catch(() => {
        setError("Could not load invoices.");
        setInvoices([]);
      });
  }, []);

  return (
    <div className="flex flex-col gap-[18px]">
      <div>
        <h1 className="text-[26px] font-bold">Payments &amp; invoices</h1>
        <p className="mt-1 text-muted">Invoice records are immutable once created.</p>
      </div>
      {error && <ErrorBox message={error} />}
      {invoices === null ? (
        <Loading label="Loading invoices…" />
      ) : invoices.length === 0 ? (
        <EmptyState title="No invoices yet" />
      ) : (
        <div className="overflow-x-auto rounded-[14px] bg-card">
          <table className="w-full min-w-[720px] text-left">
            <thead>
              <tr className="text-[11px] font-bold uppercase text-muted">
                <th className="px-5 py-3">Customer</th>
                <th className="px-5 py-3">Number</th>
                <th className="px-5 py-3">Description</th>
                <th className="px-5 py-3">Date</th>
                <th className="px-5 py-3">Amount</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((inv) => (
                <tr key={inv.id} className="border-t border-secondary-btn">
                  <td className="px-5 py-3">{inv.userName ?? inv.userEmail ?? "—"}</td>
                  <td className="px-5 py-3 font-bold">{inv.number}</td>
                  <td className="px-5 py-3 text-muted">{inv.description}</td>
                  <td className="px-5 py-3 text-muted">{formatDate(inv.createdAt)}</td>
                  <td className="px-5 py-3">
                    {formatMoney(inv.amountCents)} {inv.currency?.toUpperCase()}
                  </td>
                  <td className="px-5 py-3">
                    {inv.status === "paid" ? (
                      <Pill>PAID</Pill>
                    ) : (
                      <Pill tone="warning">{inv.status.toUpperCase()}</Pill>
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
