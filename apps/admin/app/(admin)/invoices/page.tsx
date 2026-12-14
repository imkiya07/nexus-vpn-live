"use client";

import { useEffect, useState } from "react";
import { api, formatDate, formatMoney } from "@/lib/api";
import { useDateRange, inRange } from "@/context/DateRangeContext";
import { downloadCsv } from "@/lib/csv";
import { toast } from "@/lib/toast";
import type { Invoice } from "@/lib/types";
import { EmptyState, ErrorBox, Loading, Pill } from "@/components/ui";

export default function AdminInvoicesPage() {
  const { start, end, label } = useDateRange();
  const [invoices, setInvoices] = useState<Invoice[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refundFor, setRefundFor] = useState<Invoice | null>(null);
  const [refundBusy, setRefundBusy] = useState(false);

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
      <section aria-label="Invoice stats"><div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{(() => { const list = invoices || []; const paidList = list.filter((i) => String(i.status || "").toLowerCase() === "paid"); const failed = list.filter((i) => ["failed", "payment_failed"].includes(String(i.status || "").toLowerCase())); const total = paidList.reduce((a, i) => a + Number(i.amountCents || 0), 0); const inR = list.filter((i) => inRange(String(i.createdAt || ""), start, end) && String(i.status || "").toLowerCase() === "paid").reduce((a, i) => a + Number(i.amountCents || 0), 0); const cards = [["Total revenue", `$${(total / 100).toFixed(2)}`], ["Revenue in period", `$${(inR / 100).toFixed(2)}`], ["Paid invoices", String(paidList.length)], ["Failed invoices", String(failed.length)]]; return cards.map(([l, v]) => (<div key={l} className="rounded-2xl border border-line bg-card p-4"><p className="text-xs text-muted">{l}</p><p className="mt-1 text-xl font-bold">{v}</p></div>)); })()}</div><p className="mt-2 text-xs text-muted">Period: {label}</p><button onClick={() => { downloadCsv("invoices.csv", ["id", "user_email", "amount_cents", "status", "date"], (invoices || []).map((i) => [i.id, i.userEmail || i.userId, i.amountCents, i.status, i.createdAt])); toast("Invoices CSV downloaded"); }} className="mt-2 rounded-xl bg-gradient-to-r from-[#16B9FF] to-[#00D6B2] px-3 py-2 text-sm font-semibold text-[#07111F]">Export CSV</button></section>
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
          <th className="px-5 py-3">Action</th>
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
        <td className="px-5 py-3">
          {inv.refundRequestedAt ? (
            <Pill tone="warning">Refund requested</Pill>
          ) : inv.status === "paid" ? (
            <button className="text-xs underline" onClick={() => setRefundFor(inv)}>Refund</button>
          ) : (
            <span className="text-xs text-muted">—</span>
          )}
        </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {refundFor ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-line bg-card p-6">
            <h2 className="text-lg font-semibold">Request a refund?</h2>
            <p className="text-sm leading-relaxed text-muted">
              Stripe is not connected yet, so no money moves. Confirming only records a refund request for invoice {refundFor.number} ({formatMoney(refundFor.amountCents)} {refundFor.currency?.toUpperCase()}) so it can be handled manually. The invoice amount and status stay unchanged.
            </p>
            <div className="flex justify-end gap-2">
              <button className="rounded-lg border border-line px-4 py-2 text-sm" onClick={() => setRefundFor(null)}>Cancel</button>
              <button
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                disabled={refundBusy}
                onClick={async () => {
                  setRefundBusy(true);
                  try {
                    const res = await api.refundInvoice(refundFor.id);
                    setInvoices((prev) => (prev ?? []).map((i) => (i.id === refundFor.id ? { ...i, refundRequestedAt: res.refundRequestedAt } : i)));
                    toast("Refund requested");
                    setRefundFor(null);
                  } catch (e) {
                    toast(e instanceof Error ? e.message : "Refund request failed", "error");
                  } finally {
                    setRefundBusy(false);
                  }
                }}
              >
                Confirm refund request
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>

  );
}
