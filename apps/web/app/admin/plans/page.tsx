"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, formatMoney, ApiError } from "@/lib/api";
import type { Plan } from "@/lib/types";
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

interface PlanForm {
  name: string;
  slug: string;
  tagline: string;
  monthly: string;
  yearly: string;
  twoYear: string;
  features: string;
  tier: "free" | "premium";
  highlighted: boolean;
  active: boolean;
}

const EMPTY: PlanForm = {
  name: "",
  slug: "",
  tagline: "",
  monthly: "9.99",
  yearly: "41.88",
  twoYear: "59.76",
  features: "Encrypted connections\nGlobal server access\n24/7 support",
  tier: "premium",
  highlighted: false,
  active: true,
};

function dollars(v: string): number {
  return Math.round((parseFloat(v) || 0) * 100);
}

export default function AdminPlansPage() {
  const { isSupport } = useAdminAuth();
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [form, setForm] = useState<PlanForm>(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setPlans(await api.adminPlans());
    } catch {
      setError("Could not load plans.");
      setPlans([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function startEdit(p: Plan) {
    setEditingId(p.id);
    setForm({
      name: p.name,
      slug: p.slug,
      tagline: p.tagline ?? "",
      monthly: (p.monthlyPriceCents / 100).toFixed(2),
      yearly: (p.yearlyPriceCents / 100).toFixed(2),
      twoYear: (p.twoYearPriceCents / 100).toFixed(2),
      features: p.features.join("\n"),
      tier: p.tier,
      highlighted: p.highlighted,
      active: p.active ?? true,
    });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const body: Partial<Plan> = {
      name: form.name,
      slug: form.slug,
      tagline: form.tagline || null,
      monthlyPriceCents: dollars(form.monthly),
      yearlyPriceCents: dollars(form.yearly),
      twoYearPriceCents: dollars(form.twoYear),
      features: form.features.split("\n").map((s) => s.trim()).filter(Boolean),
      tier: form.tier,
      highlighted: form.highlighted,
      active: form.active,
    };
    try {
      if (editingId) await api.updatePlan(editingId, body);
      else await api.createPlan(body);
      setForm(EMPTY);
      setEditingId(null);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save plan.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setError(null);
    try {
      await api.deletePlan(id);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Delete failed.");
    }
  }

  return (
    <div className="flex flex-col gap-[18px]">
      <div>
        <h1 className="text-[26px] font-bold">Plans &amp; pricing</h1>
        <p className="mt-1 text-muted">
          Prices are stored in cents and confirmed server-side at checkout.
        </p>
      </div>
      {isSupport && (
        <p className="text-warning">Support role: read-only — plan editing is disabled.</p>
      )}
      {error && <ErrorBox message={error} />}

      {plans === null ? (
        <Loading label="Loading plans…" />
      ) : plans.length === 0 ? (
        <EmptyState title="No plans yet" text="Create the first plan below." />
      ) : (
        <div className="flex flex-col gap-[18px]">
          {plans.map((p) => (
            <Card key={p.id} elevated={p.highlighted}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-[18px] font-bold">
                    {p.name}{" "}
                    <span className="text-muted">· {p.slug}</span>
                  </h2>
                  <p className="mt-1 text-muted">
                    Monthly {formatMoney(p.monthlyPriceCents)} · Yearly{" "}
                    {formatMoney(p.yearlyPriceCents)} · 2-Year{" "}
                    {formatMoney(p.twoYearPriceCents)}
                  </p>
                  <ul className="mt-2 text-muted">
                    {p.features.map((f) => (
                      <li key={f}>✓ {f}</li>
                    ))}
                  </ul>
                </div>
                <div className="flex flex-col items-end gap-2">
                  {p.active === false ? (
                    <Pill tone="warning">INACTIVE</Pill>
                  ) : (
                    <Pill>ACTIVE</Pill>
                  )}
                  {!isSupport && (
                    <span className="flex gap-3">
                      <button
                        className="font-bold text-cyan hover:underline"
                        onClick={() => startEdit(p)}
                      >
                        Edit
                      </button>
                      <button
                        className="font-bold text-warning hover:underline"
                        onClick={() => void remove(p.id)}
                      >
                        Delete
                      </button>
                    </span>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {!isSupport && (
        <Card>
          <h2 className="text-[17px] font-bold">
            {editingId ? "Edit plan" : "＋ New plan"}
          </h2>
          <form onSubmit={submit} className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <label className={labelCls}>Name</label>
              <input className={inputCls} required value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Slug</label>
              <input className={inputCls} required value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Tagline</label>
              <input className={inputCls} value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Tier</label>
              <select className={inputCls} value={form.tier}
                onChange={(e) => setForm({ ...form, tier: e.target.value as PlanForm["tier"] })}>
                <option value="free">free</option>
                <option value="premium">premium</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Monthly price (USD)</label>
              <input className={inputCls} type="number" step="0.01" min="0" value={form.monthly}
                onChange={(e) => setForm({ ...form, monthly: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Yearly price (USD)</label>
              <input className={inputCls} type="number" step="0.01" min="0" value={form.yearly}
                onChange={(e) => setForm({ ...form, yearly: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>2-year price (USD)</label>
              <input className={inputCls} type="number" step="0.01" min="0" value={form.twoYear}
                onChange={(e) => setForm({ ...form, twoYear: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Features (one per line)</label>
              <textarea className={`${inputCls} h-24 py-2`} value={form.features}
                onChange={(e) => setForm({ ...form, features: e.target.value })} />
            </div>
            <label className="flex items-center gap-2 text-muted">
              <input type="checkbox" checked={form.highlighted}
                onChange={(e) => setForm({ ...form, highlighted: e.target.checked })} />
              Highlighted (Premium card styling)
            </label>
            <label className="flex items-center gap-2 text-muted">
              <input type="checkbox" checked={form.active}
                onChange={(e) => setForm({ ...form, active: e.target.checked })} />
              Active
            </label>
            <div className="flex gap-3">
              <PrimaryButton type="submit" disabled={busy}>
                {busy ? "Saving…" : editingId ? "Save changes" : "Create plan"}
              </PrimaryButton>
              {editingId && (
                <SecondaryButton
                  onClick={() => {
                    setEditingId(null);
                    setForm(EMPTY);
                  }}
                >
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
