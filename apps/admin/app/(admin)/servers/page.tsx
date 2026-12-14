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
  protocol: "OPENVPN" | "WIREGUARD";
  ovpnConfig: string;
  endpointHost: string;
  endpointPort: number;
  serverPublicKey: string;
  dnsServers: string;
  mtu: number;
  addressRange: string;
  enabled: boolean;
}

const EMPTY: ServerForm = {
  name: "",
  country: "",
  countryCode: "",
  city: "",
  tier: "free",
  protocol: "OPENVPN",
  ovpnConfig: "",
  endpointHost: "",
  endpointPort: 51820,
  serverPublicKey: "",
  dnsServers: "1.1.1.1",
  mtu: 1420,
  addressRange: "10.8.0.0/24",
  enabled: true,
};

export default function AdminServersPage() {
  const { isSupport } = useAdminAuth();
  const [servers, setServers] = useState<AdminServer[] | null>(null);
  const [form, setForm] = useState<ServerForm>(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [peersFor, setPeersFor] = useState<AdminServer | null>(null);
  const [peersText, setPeersText] = useState<string | null>(null);

  async function showPeers(s: AdminServer) {
    setError(null);
    setPeersFor(s);
    setPeersText(null);
    try {
      setPeersText(await api.adminServerPeersText(s.id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load peers.");
    }
  }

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
      protocol: s.protocol ?? "OPENVPN",
      ovpnConfig: s.ovpnConfig ?? "",
      endpointHost: s.endpointHost ?? "",
      endpointPort: s.endpointPort ?? 51820,
      serverPublicKey: s.serverPublicKey ?? "",
      dnsServers: s.dnsServers ?? "1.1.1.1",
      mtu: s.mtu ?? 1420,
      addressRange: s.addressRange ?? "10.8.0.0/24",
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
      <section aria-label="Server stats"><div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{(() => { const list = servers || []; const en = list.filter((s) => s.enabled); const avg = list.length ? Math.round(list.reduce((a, s) => a + Number(s.loadPercent || 0), 0) / list.length) : 0; const cards = [["Total servers", String(list.length)], ["Enabled", String(en.length)], ["Disabled", String(list.length - en.length)], ["Average load", avg + "%"]]; return cards.map(([l, v]) => (<div key={l} className="rounded-2xl border border-line bg-card p-4"><p className="text-xs text-muted">{l}</p><p className="mt-1 text-xl font-bold">{v}</p></div>)); })()}</div></section>
      <section className="rounded-2xl border border-line bg-card p-4"><h3 className="font-semibold">Server Health by Country</h3><p className="text-xs text-muted">Average load % from the real servers list. No world map — the API provides no geo data.</p>{(() => { const by = new Map<string, { n: number; load: number }>(); (servers || []).forEach((s) => { const c = String(s.country || "Unknown"); const e = by.get(c) || { n: 0, load: 0 }; e.n += 1; e.load += Number(s.loadPercent || 0); by.set(c, e); }); const rows = [...by.entries()].map(([c, v]) => ({ c, n: v.n, avg: v.n ? Math.round(v.load / v.n) : 0 })).sort((a, b) => b.n - a.n); if (!rows.length) return <p className="mt-3 text-sm text-muted">No servers yet.</p>; return (<ul className="mt-3 space-y-3">{rows.map((r) => (<li key={r.c}><div className="flex justify-between text-sm"><span>{r.c} <span className="text-muted">({r.n} server{r.n === 1 ? "" : "s"})</span></span><span>{r.avg}% load</span></div><div className="mt-1 h-2 rounded-full bg-selected"><div className="h-2 rounded-full bg-gradient-to-r from-[#16B9FF] to-[#00D6B2]" style={{ width: `${Math.max(2, r.avg)}%` }} /></div></li>))}</ul>); })()}</section>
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
                <th className="px-5 py-3">Protocol</th>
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
                    {s.protocol === "WIREGUARD" ? (
                      <Pill>WireGuard</Pill>
                    ) : (
                      <Pill tone="neutral">OpenVPN</Pill>
                    )}
                  </td>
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
                        {s.protocol === "WIREGUARD" && (
                          <button className="font-bold text-cyan hover:underline" onClick={() => void showPeers(s)}>
                            Peers
                          </button>
                        )}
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

      {peersFor && (
        <Card>
          <h2 className="text-[17px] font-bold">
            WireGuard peers — {peersFor.name}
          </h2>
          <p className="mt-1 text-muted">
            Save this list on the server and apply it with{" "}
            <code className="font-mono text-[13px]">deploy/wg-apply-peers.sh</code>{" "}
            (see WIREGUARD.md). Lines are{" "}
            <code className="font-mono text-[13px]">&lt;client public key&gt; &lt;tunnel IP&gt;</code>;
            private keys are never shown here.
          </p>
          {peersText === null ? (
            <Loading label="Loading peers…" />
          ) : peersText.trim() === "" ? (
            <p className="mt-3 text-muted">No peers yet — they appear when customers create device keys.</p>
          ) : (
            <textarea
              readOnly
              className={`${inputCls} mt-3 h-40 py-2 font-mono text-[12px]`}
              value={peersText}
            />
          )}
          <div className="mt-3">
            <SecondaryButton onClick={() => { setPeersFor(null); setPeersText(null); }}>
              Close
            </SecondaryButton>
          </div>
        </Card>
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
            <div>
              <label className={labelCls}>Protocol</label>
              <select className={inputCls} value={form.protocol}
                onChange={(e) => setForm({ ...form, protocol: e.target.value as ServerForm["protocol"] })}>
                <option value="OPENVPN">OpenVPN</option>
                <option value="WIREGUARD">WireGuard</option>
              </select>
            </div>
            <label className="flex items-center gap-2 self-end text-muted">
              <input type="checkbox" checked={form.enabled}
                onChange={(e) => setForm({ ...form, enabled: e.target.checked })} />
              Enabled
            </label>
            {form.protocol === "OPENVPN" && (
              <div className="md:col-span-2">
                <label className={labelCls}>OpenVPN config (.ovpn contents)</label>
                <textarea
                  className={`${inputCls} h-40 py-2 font-mono text-[12px]`}
                  value={form.ovpnConfig}
                  onChange={(e) => setForm({ ...form, ovpnConfig: e.target.value })}
                  placeholder={"client\ndev tun\nproto udp\nremote …"}
                />
              </div>
            )}
            {form.protocol === "WIREGUARD" && (
              <>
                <div>
                  <label className={labelCls}>Endpoint host (public IP or hostname)</label>
                  <input className={inputCls} required value={form.endpointHost}
                    onChange={(e) => setForm({ ...form, endpointHost: e.target.value })} placeholder="203.0.113.10" />
                </div>
                <div>
                  <label className={labelCls}>Endpoint port (UDP)</label>
                  <input className={inputCls} required type="number" min={1} max={65535} value={form.endpointPort}
                    onChange={(e) => setForm({ ...form, endpointPort: Number(e.target.value) })} placeholder="51820" />
                </div>
                <div className="md:col-span-2">
                  <label className={labelCls}>Server public key</label>
                  <input className={`${inputCls} font-mono text-[12px]`} required value={form.serverPublicKey}
                    onChange={(e) => setForm({ ...form, serverPublicKey: e.target.value })}
                    placeholder="Printed by WIREGUARD_SERVER_SETUP.sh on the VPS" />
                </div>
                <div>
                  <label className={labelCls}>DNS servers (comma-separated)</label>
                  <input className={inputCls} value={form.dnsServers}
                    onChange={(e) => setForm({ ...form, dnsServers: e.target.value })} placeholder="1.1.1.1" />
                </div>
                <div>
                  <label className={labelCls}>MTU</label>
                  <input className={inputCls} type="number" min={576} max={9000} value={form.mtu}
                    onChange={(e) => setForm({ ...form, mtu: Number(e.target.value) })} placeholder="1420" />
                </div>
                <div>
                  <label className={labelCls}>Tunnel address range (CIDR)</label>
                  <input className={inputCls} required value={form.addressRange}
                    onChange={(e) => setForm({ ...form, addressRange: e.target.value })} placeholder="10.8.0.0/24" />
                  <p className="mt-1 text-muted">
                    Must match the range printed by the server setup script; the server takes the first host address, peers are allocated from the second.
                  </p>
                </div>
              </>
            )}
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
