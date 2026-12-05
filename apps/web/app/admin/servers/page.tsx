"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, flagEmoji, ApiError } from "@/lib/api";
import type { AdminServer } from "@/lib/types";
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

interface ServerForm {
  name: string;
  country: string;
  countryCode: string;
  city: string;
  tier: "free" | "premium";
  ovpnConfig: string;
  enabled: boolean;
}

const EMPTY: ServerForm = {
  name: "",
  country: "",
  countryCode: "",
  city: "",
  tier: "free",
  ovpnConfig: "",
  enabled: true,
};

export default function AdminServersPage() {
  const { isSupport } = useAdminAuth();
  const [servers, setServers] = useState<AdminServer[] | null>(null);
  const [form, setForm] = useState<ServerForm>(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setServers(await api.adminServers());
    } catch {
      setError("Could not load servers.");
      setServers([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function startEdit(s: AdminServer) {
    setEditingId(s.id);
    setForm({
      name: s.name,
      country: s.country,
      countryCode: s.countryCode,
      city: s.city,
      tier: s.tier,
      ovpnConfig: s.ovpnConfig ?? "",
      enabled: s.enabled,
    });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (editingId) await api.updateServer(editingId, { ...form });
      else await api.createServer({ ...form });
      setForm(EMPTY);
      setEditingId(null);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save server.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(s: AdminServer) {
    setError(null);
    try {
      await api.deleteServer(s.id);
      await load();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Delete failed (feed servers cannot be deleted).",
      );
    }
  }

  async function toggle(s: AdminServer) {
    setError(null);
    try {
      await api.updateServer(s.id, { enabled: !s.enabled });
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Update failed.");
    }
  }

  return (
    <div className="flex flex-col gap-[18px]">
      <div>
        <h1 className="text-[26px] font-bold">VPN servers</h1>
        <p className="mt-1 text-muted">
          Manual servers are stored in the database; the public list merges
          them with the live VPN Gate feed.
        </p>
      </div>
      {isSupport && (
        <p className="text-warning">Support role: read-only — server editing is disabled.</p>
      )}
      {error && <ErrorBox message={error} />}

      {servers === null ? (
        <Loading label="Loading servers…" />
      ) : servers.length === 0 ? (
        <EmptyState title="No servers" text="Add a manual server below." />
      ) : (
        <div className="overflow-x-auto rounded-[14px] bg-card">
          <table className="w-full min-w-[760px] text-left">
            <thead>
              <tr className="text-[11px] font-bold uppercase text-muted">
                <th className="px-5 py-3">Location</th>
                <th className="px-5 py-3">Name</th>
                <th className="px-5 py-3">Source</th>
                <th className="px-5 py-3">Tier</th>
                <th className="px-5 py-3">Load</th>
                <th className="px-5 py-3">Enabled</th>
                <th className="px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {servers.map((s) => (
                <tr key={s.id} className="border-t border-secondary-btn">
                  <td className="px-5 py-3">
                    {flagEmoji(s.countryCode)} {s.country} · {s.city}
                  </td>
                  <td className="px-5 py-3 text-muted">{s.name}</td>
                  <td className="px-5 py-3 text-muted">{s.source}</td>
                  <td className="px-5 py-3">
                    {s.tier === "premium" ? (
                      <span className="text-cyan">Premium</span>
                    ) : (
                      <span className="text-success">Free</span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-muted">{s.loadPercent}%</td>
                  <td className="px-5 py-3">
                    {s.enabled ? <Pill>ENABLED</Pill> : <Pill tone="neutral">DISABLED</Pill>}
                  </td>
                  <td className="px-5 py-3">
                    {!isSupport && s.source !== "feed" && (
                      <span className="flex gap-3">
                        <button className="font-bold text-cyan hover:underline" onClick={() => void toggle(s)}>
                          {s.enabled ? "Disable" : "Enable"}
                        </button>
                        <button className="font-bold text-cyan hover:underline" onClick={() => startEdit(s)}>
                          Edit
                        </button>
                        <button className="font-bold text-warning hover:underline" onClick={() => void remove(s)}>
                          Delete
                        </button>
                      </span>
                    )}
                    {!isSupport && s.source === "feed" && (
                      <span className="text-muted">Feed-managed</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!isSupport && (
        <Card>
          <h2 className="text-[17px] font-bold">
            {editingId ? "Edit server" : "Add manual server"}
          </h2>
          <form onSubmit={submit} className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <label className={labelCls}>Name</label>
              <input className={inputCls} required value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="US-NY-042" />
            </div>
            <div>
              <label className={labelCls}>Country</label>
              <input className={inputCls} required value={form.country}
                onChange={(e) => setForm({ ...form, country: e.target.value })} placeholder="United States" />
            </div>
            <div>
              <label className={labelCls}>Country code</label>
              <input className={inputCls} required maxLength={2} value={form.countryCode}
                onChange={(e) => setForm({ ...form, countryCode: e.target.value.toUpperCase() })} placeholder="US" />
            </div>
            <div>
              <label className={labelCls}>City</label>
              <input className={inputCls} required value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="New York" />
            </div>
            <div>
              <label className={labelCls}>Tier</label>
              <select className={inputCls} value={form.tier}
                onChange={(e) => setForm({ ...form, tier: e.target.value as ServerForm["tier"] })}>
                <option value="free">free</option>
                <option value="premium">premium</option>
              </select>
            </div>
            <label className="flex items-center gap-2 self-end text-muted">
              <input type="checkbox" checked={form.enabled}
                onChange={(e) => setForm({ ...form, enabled: e.target.checked })} />
              Enabled
            </label>
            <div className="md:col-span-2">
              <label className={labelCls}>OpenVPN config (.ovpn contents)</label>
              <textarea
                className={`${inputCls} h-40 py-2 font-mono text-[12px]`}
                value={form.ovpnConfig}
                onChange={(e) => setForm({ ...form, ovpnConfig: e.target.value })}
                placeholder={"client\ndev tun\nproto udp\nremote …"}
              />
            </div>
            <div className="flex gap-3">
              <PrimaryButton type="submit" disabled={busy}>
                {busy ? "Saving…" : editingId ? "Save changes" : "Add server"}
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
