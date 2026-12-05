"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  api,
  formatDate,
  formatMoney,
  ApiError,
} from "@/lib/api";
import type {
  BillingPeriod,
  CouponValidation,
  Invoice,
  Plan,
  Subscription,
} from "@/lib/types";
import {
  Card,
  EmptyState,
  ErrorBox,
  Loading,
  Pill,
  PrimaryButton,
  SecondaryButton,
  inputCls,
  labelCls,
} from "@/components/ui";

const PERIODS: { value: BillingPeriod; label: string }[] = [
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
  { value: "two_year", label: "2-Year" },
];

function priceFor(plan: Plan, period: BillingPeriod): number {
  if (period === "monthly") return plan.monthlyPriceCents;
  if (period === "yearly") return plan.yearlyPriceCents;
  return plan.twoYearPriceCents;
}

function BillingInner() {
  const params = useSearchParams();
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [invoices, setInvoices] = useState<Invoice[] | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [paymentsConfigured, setPaymentsConfigured] = useState<boolean | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);

  const [planId, setPlanId] = useState<string>("");
  const [period, setPeriod] = useState<BillingPeriod>("yearly");
  const [couponCode, setCouponCode] = useState("");
  const [validation, setValidation] = useState<CouponValidation | null>(null);
  const [couponMsg, setCouponMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const load = useCallback(async () => {
    try {
      const [sub, inv, pl, site] = await Promise.all([
        api.billingSubscription(),
        api.portalInvoices().catch(() => [] as Invoice[]),
        api.getPlans().catch(() => [] as Plan[]),
        api.getSite().catch(() => null),
      ]);
      setSubscription(sub);
      setInvoices(inv);
      setPlans(pl);
      setPaymentsConfigured(site ? site.paymentsConfigured : null);
      const wanted = params.get("plan");
      const wantedPeriod = params.get("period") as BillingPeriod | null;
      const premium = pl.find((p) => p.tier === "premium");
      setPlanId((prev) => {
        if (prev) return prev;
        if (wanted && pl.some((p) => p.id === wanted)) return wanted;
        return premium?.id ?? pl[0]?.id ?? "";
      });
      if (
        wantedPeriod &&
        (["monthly", "yearly", "two_year"] as string[]).includes(wantedPeriod)
      ) {
        setPeriod(wantedPeriod);
      }
    } catch {
      setError("Could not load billing information.");
      setInvoices([]);
    }
  }, [params]);

  useEffect(() => {
    void load();
  }, [load]);

  const selectedPlan = plans.find((p) => p.id === planId) ?? null;
  const listPrice = selectedPlan ? priceFor(selectedPlan, period) : 0;
  const isFreePlan = selectedPlan?.tier === "free";
  const hasActiveSub =
    subscription &&
    (subscription.status === "active" || subscription.status === "trialing");

  async function checkCoupon() {
    if (!selectedPlan || !couponCode.trim()) return;
    setCouponMsg(null);
    setValidation(null);
    try {
      const v = await api.validateCoupon({
        code: couponCode.trim(),
        planId: selectedPlan.id,
        period,
      });
      setValidation(v);
      if (!v.valid) setCouponMsg(v.reason ?? "This coupon is not valid.");
    } catch (err) {
      setCouponMsg(
        err instanceof ApiError ? err.message : "Could not validate coupon.",
      );
    }
  }

  async function checkout() {
    if (!selectedPlan) return;
    setError(null);
    setBusy(true);
    try {
      if (hasActiveSub) {
        await api.changePlan({ planId: selectedPlan.id, period });
        setError(null);
        await load();
      } else {
        const res = await api.checkout({
          planId: selectedPlan.id,
          period,
          couponCode: couponCode.trim() || undefined,
        });
        window.location.href = res.checkoutUrl;
      }
    } catch (err) {
      if (err instanceof ApiError && (err.status === 503 || err.code === "PAYMENTS_NOT_CONFIGURED")) {
        setPaymentsConfigured(false);
        setError(
          "Payments are not configured yet, so checkout is unavailable. No charge was made.",
        );
      } else {
        setError(err instanceof ApiError ? err.message : "Checkout failed.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function cancel(atPeriodEnd: boolean) {
    setBusy(true);
    setError(null);
    try {
      await api.cancelSubscription(atPeriodEnd);
      setConfirmCancel(false);
      await load();
    } catch (err) {
      if (err instanceof ApiError && err.status === 503) {
        setError(
          "Payments are not configured yet, so this subscription cannot be changed here.",
        );
      } else {
        setError(err instanceof ApiError ? err.message : "Cancel failed.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-[18px]">
      <div>
        <h1 className="text-[26px] font-bold">Billing &amp; invoices</h1>
        <p className="mt-1 text-muted">
          Your subscription, plan changes and payment history.
        </p>
      </div>

      {error && <ErrorBox message={error} />}
      {paymentsConfigured === false && (
        <div className="rounded-[14px] bg-warning-bg px-4 py-3 text-warning">
          Payments are not configured yet. You can review plans below, but
          checkout is unavailable until the store owner finishes payment
          setup. Nothing will be charged.
        </div>
      )}

      <Card>
        <h2 className="text-[17px] font-bold">Current subscription</h2>
        {subscription ? (
          <div className="mt-3 flex flex-col gap-1 text-muted">
            <p>
              <span className="font-bold text-ink">{subscription.planName}</span>{" "}
              · {String(subscription.period).replace("_", "-")} · status{" "}
              {subscription.status}
            </p>
            <p>
              Current period ends {formatDate(subscription.currentPeriodEnd)}
              {subscription.cancelAtPeriodEnd
                ? " · set to cancel at period end"
                : ""}
            </p>
            {hasActiveSub && !subscription.cancelAtPeriodEnd && (
              <div className="mt-3">
                {confirmCancel ? (
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <span className="text-warning">
                      Cancel at the end of the current period?
                    </span>
                    <PrimaryButton
                      onClick={() => void cancel(true)}
                      disabled={busy}
                    >
                      {busy ? "Cancelling…" : "Yes, cancel at period end"}
                    </PrimaryButton>
                    <SecondaryButton onClick={() => setConfirmCancel(false)}>
                      Keep my plan
                    </SecondaryButton>
                  </div>
                ) : (
                  <SecondaryButton onClick={() => setConfirmCancel(true)}>
                    Cancel subscription
                  </SecondaryButton>
                )}
              </div>
            )}
          </div>
        ) : (
          <p className="mt-3 text-muted">
            You are on the Free plan — no paid subscription yet.
          </p>
        )}
      </Card>

      <Card>
        <h2 className="text-[17px] font-bold">
          {hasActiveSub ? "Change plan" : "Choose a plan"}
        </h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div>
            <label className={labelCls} htmlFor="plan">Plan</label>
            <select
              id="plan"
              className={inputCls}
              value={planId}
              onChange={(e) => {
                setPlanId(e.target.value);
                setValidation(null);
              }}
            >
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.tier})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="period">Billing period</label>
            <select
              id="period"
              className={inputCls}
              value={period}
              onChange={(e) => {
                setPeriod(e.target.value as BillingPeriod);
                setValidation(null);
              }}
            >
              {PERIODS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {selectedPlan && (
          <div className="mt-4 flex flex-col gap-1 text-muted">
            <p>
              List price:{" "}
              <span className="font-bold text-ink">{formatMoney(listPrice)}</span>{" "}
              for the {period.replace("_", "-")} period
              {period === "yearly" && listPrice > 0
                ? ` (${formatMoney(Math.round(listPrice / 12))}/mo)`
                : ""}
              {period === "two_year" && listPrice > 0
                ? ` (${formatMoney(Math.round(listPrice / 24))}/mo)`
                : ""}
            </p>
            {validation?.valid && (
              <>
                <p>
                  Coupon {validation.code}: −
                  {formatMoney(validation.discountCents)}
                </p>
                <p>
                  Total due:{" "}
                  <span className="font-bold text-success">
                    {formatMoney(validation.totalCents)}
                  </span>{" "}
                  (calculated by the server)
                </p>
              </>
            )}
          </div>
        )}

        {!isFreePlan && (
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label className={labelCls} htmlFor="coupon">Coupon code</label>
              <input
                id="coupon"
                className={inputCls}
                value={couponCode}
                onChange={(e) => {
                  setCouponCode(e.target.value);
                  setValidation(null);
                  setCouponMsg(null);
                }}
                placeholder="e.g. NEXUS60"
              />
            </div>
            <SecondaryButton
              onClick={() => void checkCoupon()}
              disabled={!couponCode.trim()}
            >
              Apply coupon
            </SecondaryButton>
          </div>
        )}
        {couponMsg && <p className="mt-2 text-warning">{couponMsg}</p>}

        <div className="mt-5">
          <PrimaryButton
            onClick={() => void checkout()}
            disabled={busy || !selectedPlan || paymentsConfigured === false}
          >
            {busy
              ? "Working…"
              : paymentsConfigured === false
                ? "Payments not configured yet"
                : hasActiveSub
                  ? "Change plan"
                  : isFreePlan
                    ? "Continue with Free"
                    : "Continue to checkout"}
          </PrimaryButton>
          {isFreePlan && (
            <p className="mt-2 text-muted">
              The Free plan needs no payment — you are already covered by free
              access while signed in.
            </p>
          )}
        </div>
      </Card>

      <Card>
        <h2 className="text-[17px] font-bold">Invoices</h2>
        {invoices === null ? (
          <Loading label="Loading invoices…" />
        ) : invoices.length === 0 ? (
          <div className="mt-3">
            <EmptyState
              title="No invoices yet"
              text="Paid invoices will appear here."
            />
          </div>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left">
              <thead>
                <tr className="text-[11px] font-bold uppercase text-muted">
                  <th className="py-2">Number</th>
                  <th className="py-2">Description</th>
                  <th className="py-2">Date</th>
                  <th className="py-2">Amount</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => (
                  <tr key={inv.id} className="border-t border-secondary-btn">
                    <td className="py-2 font-bold">{inv.number}</td>
                    <td className="py-2 text-muted">{inv.description}</td>
                    <td className="py-2 text-muted">{formatDate(inv.createdAt)}</td>
                    <td className="py-2">
                      {formatMoney(inv.amountCents)}{" "}
                      {inv.currency?.toUpperCase()}
                    </td>
                    <td className="py-2">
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
      </Card>
    </div>
  );
}

export default function PortalBillingPage() {
  return (
    <Suspense fallback={<Loading label="Loading billing…" />}>
      <BillingInner />
    </Suspense>
  );
}
