"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { AuditLog } from "@/lib/types";
import { EmptyState, ErrorBox, Loading } from "@/components/ui";

export default function AdminAuditPage() {
  const [logs, setLogs] = useState<AuditLog[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .adminAuditLogs()
      .then(setLogs)
      .catch(() => {
        setError("Could not load audit logs.");
        setLogs([]);
      });
  }, []);

  return (
    <div className="flex flex-col gap-[18px]">
      <div className="rounded-2xl border border-line bg-card p-4"><h3 className="font-semibold">Privacy</h3><p className="mt-1 text-sm text-muted">Operational metrics only — Biku does not log user browsing activity. These audit entries record admin actions only (who did what, and when).</p></div>
      <div>
        <h1 className="text-[26px] font-bold">Audit logs</h1>
        <p className="mt-1 text-muted">Every admin mutation writes an audit row.</p>
      </div>
      {error && <ErrorBox message={error} />}
      {logs === null ? (
        <Loading label="Loading audit logs…" />
      ) : logs.length === 0 ? (
        <EmptyState title="No audit events yet" />
      ) : (
        <div className="overflow-x-auto rounded-[14px] bg-card">
          <table className="w-full min-w-[720px] text-left">
            <thead>
              <tr className="text-[11px] font-bold uppercase text-muted">
                <th className="px-5 py-3">When</th>
                <th className="px-5 py-3">Admin</th>
                <th className="px-5 py-3">Action</th>
                <th className="px-5 py-3">Entity</th>
                <th className="px-5 py-3">Details</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id} className="border-t border-secondary-btn align-top">
                  <td className="px-5 py-3 text-muted">
                    {new Date(l.createdAt).toLocaleString("en-US")}
                  </td>
                  <td className="px-5 py-3">{l.adminEmail}</td>
                  <td className="px-5 py-3 font-bold">{l.action}</td>
                  <td className="px-5 py-3 text-muted">
                    {l.entity}
                    {l.entityId ? ` · ${l.entityId}` : ""}
                  </td>
                  <td className="px-5 py-3 text-muted">{l.details ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
