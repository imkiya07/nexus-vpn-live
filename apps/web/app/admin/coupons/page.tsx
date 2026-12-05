"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, formatDate, formatMoney, ApiError } from "@/lib/api";
import type { Coupon, Plan } from "@/lib/types";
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
import { useAdminAuth } from "@/context/AdminAuthContext";

interface CouponForm {
  code: string;
  type: "percent" | "fixed";
  value: string;
  expiresAt: string;
  maxRedemptions: string;
  planIds: string[];
  active: boolean;
}

const EMPTY: CouponForm = {
  code: "",
  type: "percent",
  value: "10",
  expiresAt: "",
  maxRedemptions: "",
  planIds: [],
  active: true,
};

export default function AdminCouponsPage() {
  const { isSupport } = useAdminAuth();
  const [coupons, setCoupons] = useState<Coupon[] | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [form, setForm] = useState<CouponForm>(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [c, p] = await Promise.all([
        api.adminCoupons(),
        api.adminPlans().catch(() => [] as Plan[]),
      ]);
      setCoupons(c);
      setPlans(p);
    } catch {
      setError("Could not load coupons.");
      setCoupons([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function startEdit(c: Coupon) {
    setEditingId(c.id);
    setForm({
      code: c.code,
      type: c.type,
      value: c.type === "fixed" ? (c.value / 100).toFixed(2) : String(c.value),
      expiresAt: c.expiresAt ? c.expiresAt.slice(0, 10) : "",
      maxRedemptions: c.maxRedemptions ? String(c.maxRedemptions) : "",
      planIds: c.planIds ?? [],
      active: c.active,
    });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const body: Partial<Coupon> = {
      code: form.code.toUpperCase(),
      type: form.type,
      value:
        form.type === "fixed"
          ? Math.round((parseFloat(form.value) || 0) * 100)
          : Math.round(parseFloat(form.value) || 0),
      expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null,
      maxRedemptions: form.maxRedemptions
        ? Number(form.maxRedemptions)
        : null,
      planIds: form.planIds,
      active: form.active,
    };
    try {
      if (editingId) await api.updateCoupon(editingId, body);
      else await api.createCoupon(body);
      setForm(EMPTY);
      setEditingId(null);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save coupon.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setError(null);
    try {
      await api.deleteCoupon(id);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Delete failed.");
    }
  }

  function describe(c: Coupon): string {
    return c.type === "percent"
      ? `${c.value}% off`
      : `${formatMoney(c.value)} off`;
  }

  return (
    <div className="flex flex-col gap-[18px]">
      <div>
        <h1 className="text-[26px] font-bold">Discounts &amp; coupons</h1>
        <p className="mt-1 text-muted">
          Discounts are validated and calculated by the server at checkout.
        </p>
      </div>
      {isSupport && (
        <p className="text-warning">Support role: read-only — coupon editing is disabled.</p>
      )}
      {error && <ErrorBox message={error} />}

      {coupons === null ? (
        <Loading label="Loading coupons…" />
      ) : coupons.length === 0 ? (
        <EmptyState title="No coupons yet" text="Create the first coupon below." />
      ) : (
        <Card>
          <h2 className="text-[17px] font-bold">Active promotions</h2>
          <ul className="mt-3 flex flex-col gap-3">
            {coupons.map((c) => (
              <li
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-3 border-t border-secondary-btn pt-3 first:border-0 first:pt-0"
              >
                <span>
                  <span className="font-bold">{c.code}</span>{" "}
                  <span className="text-muted">
                    · {describe(c)}
                    {c.expiresAt ? ` · Ends ${formatDate(c.expiresAt)}` : ""}
                    {c.maxRedemptions
                      ? ` · max ${c.maxRedemptions} uses`
                      : " · unlimited uses"}
                    {typeof c.redemptionCount === "number"
                      ? ` · ${c.redemptionCount} redeemed`
                      : ""}
                  </span>
                </span>
                <span className="flex items-center gap-3">
                  {c.active ? <Pill>ACTIVE</Pill> : <Pill tone="warning">INACTIVE</Pill>}
                  {!isSupport && (
                    <>
                      <button className="font-bold text-cyan hover:underline" onClick={() => startEdit(c)}>
                        Edit
                      </button>
                      <button className="font-bold text-warning hover:underline" onClick={() => void remove(c.id)}>
                        Delete
                      </button>
                    </>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {!isSupport && (
        <Card>
          <h2 className="text-[17px] font-bold">
            {editingId ? "Edit coupon" : "＋ Create coupon"}
          </h2>
          <form onSubmit={submit} className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <label className={labelCls}>Code</label>
              <input className={inputCls} required value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="NEXUS60" />
            </div>
            <div>
              <label className={labelCls}>Type</label>
              <select className={inputCls} value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value as CouponForm["type"] })}>
                <option value="percent">Percent off</option>
                <option value="fixed">Fixed amount off</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>
                {form.type === "percent" ? "Value (%)" : "Value (USD)"}
              </label>
              <input className={inputCls} type="number" step="0.01" min="0" required value={form.value}
                onChange={(e) => setForm({ ...form, value: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Expires (optional)</label>
              <input className={inputCls} type="date" value={form.expiresAt}
                onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Max redemptions (optional)</label>
              <input className={inputCls} type="number" min="1" value={form.maxRedemptions}
                onChange={(e) => setForm({ ...form, maxRedemptions: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Eligible plans (none = all)</label>
              <div className="flex flex-col gap-1">
                {plans.map((p) => (
                  <label key={p.id} className="flex items-center gap-2 text-muted">
                    <input
                      type="checkbox"
                      checked={form.planIds.includes(p.id)}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          planIds: e.target.checked
                            ? [...form.planIds, p.id]
                            : form.planIds.filter((id) => id !== p.id),
                        })
                      }
                    />
                    {p.name}
                  </label>
                ))}
              </div>
            </div>
            <label className="flex items-center gap-2 text-muted">
              <input type="checkbox" checked={form.active}
                onChange={(e) => setForm({ ...form, active: e.target.checked })} />
              Active
            </label>
            <div className="flex gap-3">
              <PrimaryButton type="submit" disabled={busy}>
                {busy ? "Saving…" : editingId ? "Save changes" : "Create coupon"}
              </PrimaryButton>
              {editingId && (
                <SecondaryButton onClick={() => { setEditingId(null); setForm(EMPTY); }}>
                  Cancel edit
                </SecondaryButton>
              )}
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}
