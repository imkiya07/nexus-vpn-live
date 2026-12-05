"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api, flagEmoji, ApiError } from "@/lib/api";
import type { PortalServer } from "@/lib/types";
import { EmptyState, ErrorBox, Loading, Pill } from "@/components/ui";

export default function PortalServersPage() {
  const [servers, setServers] = useState<PortalServer[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    api
      .portalServers()
      .then(setServers)
      .catch(() =>
        setError("Server list unavailable right now. Please try again later."),
      );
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
      const blob = await api.downloadServerConfig(server.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${server.name || server.id}.ovpn`;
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
        </p>
      </div>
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
                    {s.tier === "premium" ? (
                      <span className="text-cyan">Premium</span>
                    ) : (
                      <span className="text-success">Free</span>
                    )}
                  </td>
                  <td className="px-5 py-3">
                    {s.accessible ? (
                      <button
                        onClick={() => void download(s)}
                        disabled={busyId === s.id}
                        className="font-bold text-cyan hover:underline disabled:opacity-50"
                      >
                        {busyId === s.id ? "Preparing…" : "Download .ovpn"}
                      </button>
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
