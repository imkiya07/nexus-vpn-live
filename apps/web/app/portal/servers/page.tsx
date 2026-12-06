"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api, flagEmoji, ApiError } from "@/lib/api";
import type { DeviceKey, PortalServer } from "@/lib/types";
import { EmptyState, ErrorBox, Loading, Pill } from "@/components/ui";

export default function PortalServersPage() {
  const [servers, setServers] = useState<PortalServer[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [deviceKeys, setDeviceKeys] = useState<DeviceKey[]>([]);
  const [deviceKeyId, setDeviceKeyId] = useState<string>("");

  useEffect(() => {
    api
      .portalServers()
      .then(setServers)
      .catch(() =>
        setError("Server list unavailable right now. Please try again later."),
      );
    api
      .listDeviceKeys()
      .then((keys) => {
        const active = keys.filter((k) => k.status === "active");
        setDeviceKeys(active);
        if (active.length > 0) setDeviceKeyId(active[0].id);
      })
      .catch(() => setDeviceKeys([]));
  }, []);

  const filtered = useMemo(() => {
    if (!servers) return [];
    if (!query) return servers;
    const q = query.toLowerCase();
    return servers.filter((s) =>
      `${s.country} ${s.city} ${s.name}`.toLowerCase().includes(q),
    );
  }, [servers, query]);

  async function download(server: PortalServer) {
    setNotice(null);
    setBusyId(server.id);
    try {
      const isWg = server.protocol === "WIREGUARD";
      if (isWg && !deviceKeyId) {
        setNotice(
          "WireGuard configs are per-device: create a device key first, then download the config for it.",
        );
        return;
      }
      const blob = isWg
        ? await api.downloadWireGuardConfig(server.id, deviceKeyId)
        : await api.downloadServerConfig(server.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = isWg
        ? `${server.name || server.id}.conf`
        : `${server.name || server.id}.ovpn`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 403 || err.code === "PREMIUM_REQUIRED")) {
        setNotice(
          "Premium required: this server is part of the Premium network. Upgrade your plan to download its configuration.",
        );
      } else if (err instanceof ApiError) {
        setNotice(err.message);
      } else {
        setNotice("Download failed. Please try again.");
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="flex flex-col gap-[18px]">
      <div>
        <h1 className="text-[26px] font-bold">VPN servers</h1>
        <p className="mt-1 text-muted">
          Download an OpenVPN configuration for any server your plan can access.
          WireGuard servers issue a per-device .conf — pick the device key it
          belongs to.
        </p>
      </div>
      {deviceKeys.length > 1 && (
        <label className="flex max-w-md items-center gap-3 text-muted">
          Device key
          <select
            className="h-10 flex-1 rounded-[14px] border border-secondary-btn bg-card px-3 text-ink"
            value={deviceKeyId}
            onChange={(e) => setDeviceKeyId(e.target.value)}
          >
            {deviceKeys.map((k) => (
              <option key={k.id} value={k.id}>
                {k.label} · {k.fingerprint}
              </option>
            ))}
          </select>
        </label>
      )}
      <input
        className="h-10 w-full max-w-md rounded-[14px] border border-secondary-btn bg-card px-3 text-ink placeholder:text-muted"
        placeholder="Search country or city…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {notice && <ErrorBox message={notice} />}
      {error ? (
        <ErrorBox message={error} />
      ) : servers === null ? (
        <Loading label="Loading servers…" />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No servers found"
          text="Try a different search, or check back later."
        />
      ) : (
        <div className="overflow-x-auto rounded-[14px] bg-card">
          <table className="w-full min-w-[640px] text-left">
            <thead>
              <tr className="text-[11px] font-bold uppercase text-muted">
                <th className="px-5 py-3">Location</th>
                <th className="px-5 py-3">Server</th>
                <th className="px-5 py-3">Speed</th>
                <th className="px-5 py-3">Load</th>
                <th className="px-5 py-3">Protocol</th>
                <th className="px-5 py-3">Tier</th>
                <th className="px-5 py-3">Config</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => (
                <tr key={s.id} className="border-t border-secondary-btn">
                  <td className="px-5 py-3">
                    {flagEmoji(s.countryCode)} {s.country} · {s.city}
                  </td>
                  <td className="px-5 py-3 text-muted">{s.name}</td>
                  <td className="px-5 py-3 text-muted">
                    {s.speedMbps > 0 ? `${s.speedMbps} Mbps` : "—"}
                  </td>
                  <td className="px-5 py-3 text-muted">{s.loadPercent}%</td>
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
                  <td className="px-5 py-3">
                    {s.accessible ? (
                      s.protocol === "WIREGUARD" && deviceKeys.length === 0 ? (
                        <Link
                          href="/portal/devices"
                          className="font-bold text-cyan hover:underline"
                        >
                          Create a device key first
                        </Link>
                      ) : (
                        <button
                          onClick={() => void download(s)}
                          disabled={busyId === s.id}
                          className="font-bold text-cyan hover:underline disabled:opacity-50"
                        >
                          {busyId === s.id
                            ? "Preparing…"
                            : s.protocol === "WIREGUARD"
                              ? "Download WireGuard config"
                              : "Download .ovpn"}
                        </button>
                      )
                    ) : (
                      <span className="flex items-center gap-2">
                        <Pill tone="warning">PREMIUM</Pill>
                        <Link
                          href="/portal/billing"
                          className="font-bold text-cyan hover:underline"
                        >
                          Upgrade
                        </Link>
                      </span>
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
