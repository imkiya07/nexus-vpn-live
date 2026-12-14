"use client";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import type { AdminCustomer, Plan } from "@/lib/types";
import { toast } from "@/lib/toast";
import { Card, EmptyState, ErrorBox, Loading, Pill, PrimaryButton, SecondaryButton, inputCls, labelCls } from "@/components/ui";

function money(cents: number) {
  return `$${(cents / 100).toFixed(2)}`;
}

function formatDate(d: string) {
  return new Date(d).toLocaleDateString();
}

function AdminUsersPage() {
  const searchParams = useSearchParams();
  const initialQ = searchParams.get("q") || "";
  const [q, setQ] = useState(initialQ);
  const [users, setUsers] = useState<AdminCustomer[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [grantFor, setGrantFor] = useState<string | null>(null);
  const [grantPlanId, setGrantPlanId] = useState("");
  const [grantDays, setGrantDays] = useState(30);
  const [detail, setDetail] = useState<Record<string, any> | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [addName, setAddName] = useState("");
  const [addEmail, setAddEmail] = useState("");
  const [addPassword, setAddPassword] = useState("");
  const [addPlanId, setAddPlanId] = useState("");
  const [deleteFor, setDeleteFor] = useState<AdminCustomer | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [gdprOn, setGdprOn] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.adminUsers(q);
      if (Array.isArray(res)) {
        setUsers(res);
        setTotal(res.length);
        setPage(1);
      } else {
        setUsers(res.users);
        setTotal(res.total);
        setPage(res.page);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load users");
    } finally {
      setLoading(false);
    }
  }, [q]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    api.adminPlans().then(setPlans).catch(() => setPlans([]));
    api.adminSettings().then((s) => setGdprOn(s.gdprComplianceMode === true)).catch(() => setGdprOn(false));
  }, []);

  async function openDetail(id: string) {
    setDetailLoading(true);
    try {
      const d = await api.adminUser(id);
      setDetail(d as unknown as Record<string, any>);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Failed to load user", "error");
    } finally {
      setDetailLoading(false);
    }
  }

  async function submitGrant() {
    if (!grantFor || !grantPlanId) return;
    try {
      await api.grantPremium(grantFor, grantPlanId, grantDays);
      toast("Premium granted");
      setGrantFor(null);
      setGrantPlanId("");
      load();
      if (detail) openDetail(detail.id as string);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Grant failed", "error");
    }
  }

  async function revokePremium(id: string) {
    try {
      await api.revokePremium(id);
      toast("Premium revoked");
      load();
      if (detail) openDetail(detail.id as string);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Revoke failed", "error");
    }
  }

  async function submitAdd() {
    try {
      await api.createUser({ name: addName, email: addEmail, password: addPassword, planId: addPlanId || undefined });
      toast("User created");
      setShowAdd(false);
      setAddName("");
      setAddEmail("");
      setAddPassword("");
      setAddPlanId("");
      load();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Create user failed", "error");
    }
  }

  async function toggleSuspend(u: AdminCustomer) {
    setBusyId(u.id);
    try {
      if (u.suspendedAt) {
        await api.unsuspendUser(u.id);
        toast("User activated");
      } else {
        await api.suspendUser(u.id);
        toast("User suspended");
      }
      load();
      if (detail) openDetail(detail.id as string);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Update failed", "error");
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDelete() {
    if (!deleteFor) return;
    setBusyId(deleteFor.id);
    try {
      await api.deleteUser(deleteFor.id);
      toast("User deleted");
      setDeleteFor(null);
      if (detail?.id === deleteFor.id) setDetail(null);
      load();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Delete failed", "error");
    } finally {
      setBusyId(null);
    }
  }

  async function exportUserData(id: string) {
    try {
      const data = await api.exportUser(id);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `user-${id}-export.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast("User data exported");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Export failed", "error");
    }
  }

  const detailSub = detail?.subscriptions?.[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Users</h1>
          <p className="text-sm text-muted">{total} users</p>
        </div>
        <div className="ml-auto flex gap-2">
          <input className={inputCls} placeholder="Search name or email" value={q} onChange={(e) => setQ(e.target.value)} />
          <PrimaryButton onClick={() => setShowAdd(true)}>Add User</PrimaryButton>
        </div>
      </div>
      {error ? <ErrorBox message={error} /> : null}
      {loading ? (
        <Loading label="Loading users..." />
      ) : users.length === 0 ? (
        <EmptyState title="No users found" text="Try a different search." />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs uppercase tracking-wide text-muted">
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b border-line last:border-0">
                    <td className="px-4 py-3">
                      <div className="font-medium">{u.name}</div>
                      <div className="text-xs text-muted">{u.email}</div>
                    </td>
                    <td className="px-4 py-3">{u.subscription?.planName ?? "Free"}</td>
                    <td className="px-4 py-3">
                      {u.suspendedAt ? <Pill tone="warning">Suspended</Pill> : <Pill tone="success">Active</Pill>}
                    </td>
                    <td className="px-4 py-3">{formatDate(u.createdAt)}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <button className="text-xs underline" onClick={() => openDetail(u.id)}>View</button>
                        <button className="text-xs underline" disabled={busyId === u.id} onClick={() => toggleSuspend(u)}>
                          {u.suspendedAt ? "Activate" : "Suspend"}
                        </button>
                        <button className="text-xs text-red-500 underline" onClick={() => setDeleteFor(u)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      <p className="text-xs text-muted">Page {page} — {users.length} of {total} users shown.</p>
      {grantFor ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <Card className="w-full max-w-md space-y-4 p-6">
            <h2 className="text-lg font-semibold">Grant premium</h2>
            <div>
              <label className={labelCls}>Plan</label>
              <select className={inputCls} value={grantPlanId} onChange={(e) => setGrantPlanId(e.target.value)}>
                <option value="">Select a plan</option>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Days</label>
              <input className={inputCls} type="number" min={1} value={grantDays} onChange={(e) => setGrantDays(Number(e.target.value) || 30)} />
            </div>
            <div className="flex justify-end gap-2">
              <SecondaryButton onClick={() => setGrantFor(null)}>Cancel</SecondaryButton>
              <PrimaryButton onClick={submitGrant} disabled={!grantPlanId}>Grant</PrimaryButton>
            </div>
          </Card>
        </div>
      ) : null}
      {showAdd ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <Card className="w-full max-w-md space-y-4 p-6">
            <h2 className="text-lg font-semibold">Add User</h2>
            <div>
              <label className={labelCls}>Full Name</label>
              <input className={inputCls} value={addName} onChange={(e) => setAddName(e.target.value)} placeholder="Jane Doe" />
            </div>
            <div>
              <label className={labelCls}>Email</label>
              <input className={inputCls} type="email" value={addEmail} onChange={(e) => setAddEmail(e.target.value)} placeholder="jane@example.com" />
            </div>
            <div>
              <label className={labelCls}>Password</label>
              <input className={inputCls} type="password" value={addPassword} onChange={(e) => setAddPassword(e.target.value)} placeholder="At least 8 characters" />
            </div>
            <div>
              <label className={labelCls}>Plan (optional)</label>
              <select className={inputCls} value={addPlanId} onChange={(e) => setAddPlanId(e.target.value)}>
                <option value="">No plan grant</option>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <SecondaryButton onClick={() => setShowAdd(false)}>Cancel</SecondaryButton>
              <PrimaryButton onClick={submitAdd} disabled={!addName || !addEmail || addPassword.length < 8}>Create user</PrimaryButton>
            </div>
          </Card>
        </div>
      ) : null}
      {deleteFor ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <Card className="w-full max-w-md space-y-4 p-6">
            <h2 className="text-lg font-semibold">Delete user?</h2>
            <p className="text-sm text-muted">
              This permanently deletes {deleteFor.name} ({deleteFor.email}) and their device keys and subscriptions. This cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <SecondaryButton onClick={() => setDeleteFor(null)}>Cancel</SecondaryButton>
              <button className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50" disabled={busyId === deleteFor.id} onClick={confirmDelete}>
                Delete user
              </button>
            </div>
          </Card>
        </div>
      ) : null}
      {detail ? (
        <div className="fixed inset-y-0 right-0 z-50 w-full max-w-md overflow-y-auto border-l border-line bg-page p-6 shadow-xl">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-lg font-semibold">{detail.name}</h2>
              <p className="text-sm text-muted">{detail.email}</p>
              <p className="mt-1 text-xs text-muted">Joined {formatDate(detail.createdAt)}{detail.suspendedAt ? ` — Suspended since ${formatDate(detail.suspendedAt)}` : ""}</p>
            </div>
            <button className="text-sm underline" onClick={() => setDetail(null)}>Close</button>
          </div>
          {detailLoading ? <Loading label="Loading user..." /> : null}
          <div className="mt-4 flex flex-wrap gap-2">
            <SecondaryButton onClick={() => { setGrantFor(detail.id as string); setGrantPlanId(""); }}>Grant premium</SecondaryButton>
            {detailSub?.status === "active" ? <SecondaryButton onClick={() => revokePremium(detail.id as string)}>Revoke premium</SecondaryButton> : null}
            <SecondaryButton onClick={() => toggleSuspend({ id: detail.id, name: detail.name, email: detail.email, createdAt: detail.createdAt, suspendedAt: detail.suspendedAt } as AdminCustomer)}>
              {detail.suspendedAt ? "Activate" : "Suspend"}
            </SecondaryButton>
            {gdprOn ? <SecondaryButton onClick={() => exportUserData(detail.id as string)}>Export user data</SecondaryButton> : null}
          </div>
          {!gdprOn ? <p className="mt-2 text-xs text-muted">Export user data is available when GDPR Compliance Mode is on in Settings.</p> : null}
          <div className="mt-6 space-y-4">
            <div>
              <h3 className="text-sm font-semibold">Plan</h3>
              <p className="text-sm text-muted">{detailSub ? `${detailSub.planName} — ${detailSub.status} (${detailSub.period}) until ${detailSub.currentPeriodEnd ? formatDate(detailSub.currentPeriodEnd) : "—"}` : "Free"}</p>
            </div>
            <div>
              <h3 className="text-sm font-semibold">Subscriptions</h3>
              {(detail.subscriptions ?? []).length === 0 ? <p className="text-sm text-muted">None</p> : (detail.subscriptions ?? []).map((s: any) => (
                <p key={s.id} className="text-sm text-muted">{s.planName} — {s.status} — {s.currentPeriodEnd ? formatDate(s.currentPeriodEnd) : "—"}</p>
              ))}
            </div>
            <div>
              <h3 className="text-sm font-semibold">Invoices</h3>
              {(detail.invoices ?? []).length === 0 ? <p className="text-sm text-muted">None</p> : (detail.invoices ?? []).map((inv: any) => (
                <p key={inv.id} className="text-sm text-muted">{inv.description || inv.number} — {money(inv.amountCents)} — {formatDate(inv.createdAt)}</p>
              ))}
            </div>
            <div>
              <h3 className="text-sm font-semibold">Device keys</h3>
              {(detail.deviceKeys ?? []).length === 0 ? <p className="text-sm text-muted">None</p> : (detail.deviceKeys ?? []).map((k: any) => (
                <p key={k.id} className="text-sm text-muted">{k.label} — {k.status} — {formatDate(k.createdAt)}</p>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function UsersPage() {
  return (
    <Suspense fallback={<Loading label="Loading users..." />}>
      <AdminUsersPage />
    </Suspense>
  );
}
