"use client";

import { useCallback, useEffect, useState } from "react";
import { api, formatDate, ApiError } from "@/lib/api";
import type { AdminCustomer, Plan } from "@/lib/types";
import {
  Card,
  EmptyState,
  ErrorBox,
  Loading,
  Pill,
  SecondaryButton,
  inputCls,
  labelCls,
} from "@/components/ui";
import { useAdminAuth } from "@/context/AdminAuthContext";

export default function AdminUsersPage() {
  const { isSupport } = useAdminAuth();
  const [users, setUsers] = useState<AdminCustomer[] | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [grantFor, setGrantFor] = useState<string | null>(null);
  const [grantPlanId, setGrantPlanId] = useState("");
  const [grantDays, setGrantDays] = useState("30");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (q: string) => {
    try {
      const res = await api.adminUsers(q);
      setUsers(Array.isArray(res) ? res : res.users);
    } catch {
      setError("Could not load users.");
      setUsers([]);
    }
  }, []);

  useEffect(() => {
    void load("");
    api.adminPlans().then(setPlans).catch(() => setPlans([]));
  }, [load]);

  useEffect(() => {
    const premium = plans.find((p) => p.tier === "premium");
    if (premium && !grantPlanId) setGrantPlanId(premium.id);
  }, [plans, grantPlanId]);

  async function grant(userId: string) {
    setBusy(true);
    setError(null);
    try {
      await api.grantPremium(userId, grantPlanId, Number(grantDays) || 30);
      setGrantFor(null);
      await load(search);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Grant failed.");
    } finally {
      setBusy(false);
    }
  }

  async function revoke(userId: string) {
    setBusy(true);
    setError(null);
    try {
      await api.revokePremium(userId);
      await load(search);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Revoke failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-[18px]">
      <div>
        <h1 className="text-[26px] font-bold">Users</h1>
        <p className="mt-1 text-muted">Customer accounts and premium access.</p>
      </div>
      {isSupport && (
        <p className="text-warning">
          Support role: read-only — grant/revoke controls are disabled.
        </p>
      )}
      {error && <ErrorBox message={error} />}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void load(search);
        }}
        className="flex max-w-md gap-3"
      >
        <input
          className={inputCls}
          placeholder="Search users…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <SecondaryButton onClick={() => void load(search)}>Search</SecondaryButton>
      </form>

      {users === null ? (
        <Loading label="Loading users…" />
      ) : users.length === 0 ? (
        <EmptyState title="No users found" text="No customer accounts match." />
      ) : (
        <div className="overflow-x-auto rounded-[14px] bg-card">
          <table className="w-full min-w-[720px] text-left">
            <thead>
              <tr className="text-[11px] font-bold uppercase text-muted">
                <th className="px-5 py-3">Customer</th>
                <th className="px-5 py-3">Joined</th>
                <th className="px-5 py-3">Subscription</th>
                <th className="px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const sub = u.subscription;
                const premium =
                  sub &&
                  sub.tier === "premium" &&
                  (sub.status === "active" || sub.status === "trialing");
                return (
                  <tr key={u.id} className="border-t border-secondary-btn align-top">
                    <td className="px-5 py-3">
                      <span className="font-bold">{u.name}</span>
                      <br />
                      <span className="text-muted">{u.email}</span>
                    </td>
                    <td className="px-5 py-3 text-muted">{formatDate(u.createdAt)}</td>
                    <td className="px-5 py-3">
                      {sub ? (
                        <span className="flex flex-col gap-1">
                          <span>
                            {sub.planName} · {sub.status}
                          </span>
                          {premium && <Pill>PREMIUM ACTIVE</Pill>}
                        </span>
                      ) : (
                        <span className="text-muted">Free</span>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      {!isSupport && (
                        <span className="flex flex-col gap-2">
                          <span className="flex gap-3">
                            <button
                              className="font-bold text-cyan hover:underline"
                              onClick={() =>
                                setGrantFor(grantFor === u.id ? null : u.id)
                              }
                            >
                              Grant premium
                            </button>
                            {premium && (
                              <button
                                className="font-bold text-warning hover:underline"
                                onClick={() => void revoke(u.id)}
                                disabled={busy}
                              >
                                Revoke
                              </button>
                            )}
                          </span>
                          {grantFor === u.id && (
                            <span className="flex flex-wrap items-end gap-2">
                              <span>
                                <label className={labelCls}>Plan</label>
                                <select
                                  className={`${inputCls} w-40`}
                                  value={grantPlanId}
                                  onChange={(e) => setGrantPlanId(e.target.value)}
                                >
                                  {plans.map((p) => (
                                    <option key={p.id} value={p.id}>
                                      {p.name}
                                    </option>
                                  ))}
                                </select>
                              </span>
                              <span>
                                <label className={labelCls}>Days</label>
                                <input
                                  className={`${inputCls} w-24`}
                                  type="number"
                                  min={1}
                                  value={grantDays}
                                  onChange={(e) => setGrantDays(e.target.value)}
                                />
                              </span>
                              <SecondaryButton
                                onClick={() => void grant(u.id)}
                                disabled={busy || !grantPlanId}
                              >
                                {busy ? "Granting…" : "Grant"}
                              </SecondaryButton>
                            </span>
                          )}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Card>
        <p className="text-muted">
          Grants create a manual (admin) subscription that starts immediately
          and extends any existing manual premium by the chosen number of days.
        </p>
      </Card>
    </div>
  );
}
