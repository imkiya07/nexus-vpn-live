"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, formatDate, ApiError } from "@/lib/api";
import type { DeviceKey } from "@/lib/types";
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

export default function PortalDevicesPage() {
  const [keys, setKeys] = useState<DeviceKey[] | null>(null);
  const [label, setLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [freshSecret, setFreshSecret] = useState<{
    label: string;
    secret: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setKeys(await api.listDeviceKeys());
    } catch {
      setError("Could not load your device keys.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function create(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const created = await api.createDeviceKey(label.trim() || "My device");
      setFreshSecret({ label: created.label, secret: created.secret });
      setCopied(false);
      setLabel("");
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create key.");
    } finally {
      setBusy(false);
    }
  }

  async function revoke(id: string) {
    setError(null);
    try {
      await api.revokeDeviceKey(id);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Revoke failed.");
    }
  }

  async function rotate(key: DeviceKey) {
    setError(null);
    try {
      const created = await api.rotateDeviceKey(key.id);
      setFreshSecret({ label: created.label, secret: created.secret });
      setCopied(false);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Rotate failed.");
    }
  }

  async function copySecret() {
    if (!freshSecret) return;
    try {
      await navigator.clipboard.writeText(freshSecret.secret);
      setCopied(true);
    } catch {
      /* clipboard unavailable — user can select manually */
    }
  }

  return (
    <div className="flex flex-col gap-[18px]">
      <div>
        <h1 className="text-[26px] font-bold">My devices</h1>
        <p className="mt-1 text-muted">
          Device keys connect your devices to NEXUS VPN. A key&apos;s secret is
          shown only once — copy it when it appears.
        </p>
      </div>

      {error && <ErrorBox message={error} />}

      {freshSecret && (
        <Card elevated>
          <div className="flex items-center justify-between">
            <h2 className="text-[17px] font-bold">
              New key for “{freshSecret.label}”
            </h2>
            <Pill>SHOWN ONCE</Pill>
          </div>
          <p className="mt-2 text-muted">
            Copy this secret now. It will never be displayed again.
          </p>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row">
            <code className="flex-1 break-all rounded-[14px] bg-page px-3 py-2 text-cyan">
              {freshSecret.secret}
            </code>
            <SecondaryButton onClick={() => void copySecret()}>
              {copied ? "Copied ✓" : "Copy"}
            </SecondaryButton>
            <SecondaryButton onClick={() => setFreshSecret(null)}>
              Done
            </SecondaryButton>
          </div>
        </Card>
      )}

      <Card>
        <h2 className="text-[17px] font-bold">Create a device key</h2>
        <form onSubmit={create} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className={labelCls} htmlFor="label">Device label</label>
            <input
              id="label"
              className={inputCls}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. My iPhone"
            />
          </div>
          <PrimaryButton type="submit" disabled={busy}>
            {busy ? "Creating…" : "Create key"}
          </PrimaryButton>
        </form>
      </Card>

      {keys === null ? (
        <Loading label="Loading device keys…" />
      ) : keys.length === 0 ? (
        <EmptyState
          title="No device keys yet"
          text="Create your first key to connect a device."
        />
      ) : (
        <div className="overflow-x-auto rounded-[14px] bg-card">
          <table className="w-full min-w-[640px] text-left">
            <thead>
              <tr className="text-[11px] font-bold uppercase text-muted">
                <th className="px-5 py-3">Label</th>
                <th className="px-5 py-3">Fingerprint</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Created</th>
                <th className="px-5 py-3">Last used</th>
                <th className="px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {keys.map((k) => (
                <tr key={k.id} className="border-t border-secondary-btn">
                  <td className="px-5 py-3 font-bold">{k.label}</td>
                  <td className="px-5 py-3 font-mono text-[12px] text-muted">
                    {k.fingerprint}
                  </td>
                  <td className="px-5 py-3">
                    {k.status === "active" ? (
                      <span className="font-bold text-success">ACTIVE</span>
                    ) : (
                      <span className="font-bold text-muted">
                        {k.status.toUpperCase()}
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-muted">{formatDate(k.createdAt)}</td>
                  <td className="px-5 py-3 text-muted">
                    {k.lastUsedAt ? formatDate(k.lastUsedAt) : "Never"}
                  </td>
                  <td className="px-5 py-3">
                    {k.status === "active" && (
                      <span className="flex gap-3">
                        <button
                          onClick={() => void rotate(k)}
                          className="font-bold text-cyan hover:underline"
                        >
                          Rotate
                        </button>
                        <button
                          onClick={() => void revoke(k.id)}
                          className="font-bold text-warning hover:underline"
                        >
                          Revoke
                        </button>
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
