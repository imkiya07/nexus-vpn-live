"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import type { ApiKeyRecord } from "@/lib/types";
import { toast } from "@/lib/toast";
import { Card, EmptyState, ErrorBox, Loading, Pill, PrimaryButton, SecondaryButton, inputCls, labelCls } from "@/components/ui";

export default function AdminSecurityPage() {
  const [keys, setKeys] = useState<ApiKeyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [keyName, setKeyName] = useState("");
  const [newKey, setNewKey] = useState<ApiKeyRecord | null>(null);
  const [gdprOn, setGdprOn] = useState(false);
  const [autoDeleteOn, setAutoDeleteOn] = useState(false);
  const [cleanupResult, setCleanupResult] = useState<string | null>(null);

  async function loadKeys() {
    try {
      setKeys(await api.adminApiKeys());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load API keys");
    }
  }

  useEffect(() => {
    (async () => {
      setLoading(true);
      await loadKeys();
      try {
        const s = await api.adminSettings();
        setGdprOn(s.gdprComplianceMode === true);
        setAutoDeleteOn(s.autoDataDeletion90d === true);
      } catch {
        /* settings are optional for this page */
      }
      setLoading(false);
    })();
  }, []);

  async function saveSetting(key: string, value: boolean) {
    try {
      await api.updateSettings({ [key]: value });
      toast("Setting saved");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Save failed", "error");
      if (key === "gdprComplianceMode") setGdprOn(!value);
      if (key === "autoDataDeletion90d") setAutoDeleteOn(!value);
    }
  }

  async function createKey() {
    if (!keyName.trim()) return;
    try {
      const created = await api.createApiKey(keyName.trim());
      setNewKey(created);
      setKeyName("");
      setShowCreate(false);
      loadKeys();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Create key failed", "error");
    }
  }

  async function revokeKey(id: string) {
    try {
      await api.revokeApiKey(id);
      toast("API key revoked");
      loadKeys();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Revoke failed", "error");
    }
  }

  async function runCleanup() {
    try {
      const res = await api.cleanupAuditLogs();
      setCleanupResult(`Removed ${res.removed} audit log entries older than 90 days.`);
      toast("Cleanup finished");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Cleanup failed", "error");
    }
  }

  const activeKeys = keys.filter((k) => !k.revokedAt);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Security</h1>
        <p className="text-sm text-muted">API keys and privacy &amp; compliance controls.</p>
      </div>
      {error ? <ErrorBox message={error} /> : null}
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="p-5">
          <div className="text-sm text-muted">Total API keys</div>
          <div className="text-3xl font-semibold">{keys.length}</div>
        </Card>
        <Card className="p-5">
          <div className="text-sm text-muted">Active API keys</div>
          <div className="text-3xl font-semibold">{activeKeys.length}</div>
        </Card>
      </div>
      <Card className="p-5">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-semibold">API Keys</h2>
          <p className="text-sm text-muted">Keys allow read-only access to admin GET endpoints via the x-api-key header.</p>
          <div className="ml-auto">
            <PrimaryButton onClick={() => setShowCreate(true)}>Create API Key</PrimaryButton>
          </div>
        </div>
        {loading ? (
          <Loading label="Loading API keys..." />
        ) : keys.length === 0 ? (
          <EmptyState title="No API keys" text="Create your first API key for read-only admin access." />
        ) : (
          <div className="mt-4 divide-y divide-line">
            {keys.map((k) => (
              <div key={k.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{k.name}</div>
                  <div className="text-xs text-muted">
                    Prefix {k.keyPrefix} · Created {new Date(k.createdAt).toLocaleDateString()}
                    {k.lastUsedAt ? ` · Last used ${new Date(k.lastUsedAt).toLocaleString()}` : " · Never used"}
                  </div>
                </div>
                {k.revokedAt ? <Pill tone="warning">Revoked</Pill> : <Pill tone="success">Active</Pill>}
                {!k.revokedAt ? <button className="text-xs text-red-500 underline" onClick={() => revokeKey(k.id)}>Revoke</button> : null}
              </div>
            ))}
          </div>
        )}
      </Card>
      <Card className="space-y-4 p-5">
        <h2 className="text-lg font-semibold">Privacy &amp; Compliance</h2>
        <label className="flex items-start gap-3">
          <input type="checkbox" className="mt-1" checked={gdprOn} onChange={(e) => { setGdprOn(e.target.checked); saveSetting("gdprComplianceMode", e.target.checked); }} />
          <span>
            <span className="block font-medium">GDPR Compliance Mode</span>
            <span className="block text-sm text-muted">When on, the Users page shows an &ldquo;Export user data&rdquo; button that downloads that user&rsquo;s real data as JSON.</span>
          </span>
        </label>
        <label className="flex items-start gap-3">
          <input type="checkbox" className="mt-1" checked={autoDeleteOn} onChange={(e) => { setAutoDeleteOn(e.target.checked); saveSetting("autoDataDeletion90d", e.target.checked); }} />
          <span>
            <span className="block font-medium">Automatic Data Deletion (90 days)</span>
            <span className="block text-sm text-muted">When on, the API deletes audit log entries older than 90 days on startup.</span>
          </span>
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <SecondaryButton onClick={runCleanup}>Run cleanup now</SecondaryButton>
          {cleanupResult ? <span className="text-sm text-muted">{cleanupResult}</span> : null}
        </div>
        <div className="border-t border-line pt-4">
          <span className="block font-medium">Data Encryption at Rest</span>
          <span className="block text-sm text-muted">Enabled — database provider-managed. Encryption at rest is handled by the database provider, not by a toggle.</span>
        </div>
        <p className="text-sm text-muted">
          <Link className="underline" href="/audit">View audit log</Link>
        </p>
      </Card>
      {showCreate ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <Card className="w-full max-w-md space-y-4 p-6">
            <h2 className="text-lg font-semibold">Create API Key</h2>
            <div>
              <label className={labelCls}>Key name</label>
              <input className={inputCls} value={keyName} onChange={(e) => setKeyName(e.target.value)} placeholder="e.g. Monitoring" />
            </div>
            <div className="flex justify-end gap-2">
              <SecondaryButton onClick={() => setShowCreate(false)}>Cancel</SecondaryButton>
              <PrimaryButton onClick={createKey} disabled={!keyName.trim()}>Create key</PrimaryButton>
            </div>
          </Card>
        </div>
      ) : null}
      {newKey?.key ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <Card className="w-full max-w-md space-y-4 p-6">
            <h2 className="text-lg font-semibold">API key created</h2>
            <p className="text-sm text-muted">Copy this key now. It is shown only once — only its hash is stored.</p>
            <code className="block break-all rounded-lg bg-secondary-btn p-3 text-sm">{newKey.key}</code>
            <div className="flex justify-end gap-2">
              <SecondaryButton onClick={() => { navigator.clipboard?.writeText(newKey.key ?? ""); toast("Key copied"); }}>Copy</SecondaryButton>
              <PrimaryButton onClick={() => setNewKey(null)}>Done</PrimaryButton>
            </div>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
