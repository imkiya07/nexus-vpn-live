"use client";

import { useEffect, useState, type FormEvent } from "react";
import { api, ApiError } from "@/lib/api";
import type { AdminSettings, SiteFeature, SiteMetric } from "@/lib/types";
import {
  Card,
  ErrorBox,
  Loading,
  Pill,
  PrimaryButton,
  inputCls,
  labelCls,
} from "@/components/ui";
import { useAdminAuth } from "@/context/AdminAuthContext";

export default function AdminSettingsPage() {
  const { isSupport } = useAdminAuth();
  const [settings, setSettings] = useState<AdminSettings | null>(null);
  const [brandName, setBrandName] = useState("");
  const [supportEmail, setSupportEmail] = useState("");
  const [heroBadge, setHeroBadge] = useState("");
  const [heroTitle, setHeroTitle] = useState("");
  const [heroSubtitle, setHeroSubtitle] = useState("");
  const [heroTrustedBy, setHeroTrustedBy] = useState("");
  const [metrics, setMetrics] = useState<SiteMetric[]>([]);
  const [features, setFeatures] = useState<SiteFeature[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .adminSettings()
      .then((s) => {
        setSettings(s);
        setBrandName(s.brandName ?? "");
        setSupportEmail(s.supportEmail ?? "");
        setHeroBadge(s.hero?.badge ?? "");
        setHeroTitle(s.hero?.title ?? "");
        setHeroSubtitle(s.hero?.subtitle ?? "");
        setHeroTrustedBy(s.hero?.trustedBy ?? "");
        setMetrics(s.metrics ?? []);
        setFeatures(s.features ?? []);
      })
      .catch(() => setError("Could not load settings."));
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const updated = await api.updateSettings({
        brandName,
        supportEmail,
        hero: {
          badge: heroBadge,
          title: heroTitle,
          subtitle: heroSubtitle,
          trustedBy: heroTrustedBy,
        },
        metrics,
        features,
      });
      setSettings(updated);
      setSaved(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save settings.");
    } finally {
      setBusy(false);
    }
  }

  if (!settings && !error) return <Loading label="Loading settings…" />;

  return (
    <div className="flex flex-col gap-[18px]">
      <div>
        <h1 className="text-[26px] font-bold">Settings</h1>
        <p className="mt-1 text-muted">Site content shown on the public website.</p>
      </div>
      {isSupport && (
        <p className="text-warning">Support role: settings are read-only.</p>
      )}
      {error && <ErrorBox message={error} />}

      <Card>
        <h2 className="text-[17px] font-bold">Integrations</h2>
        <div className="mt-3 flex flex-col gap-2">
          <p className="flex items-center gap-3">
            Stripe payments{" "}
            {settings?.stripeConfigured ? (
              <Pill>CONFIGURED</Pill>
            ) : (
              <Pill tone="warning">NOT CONFIGURED</Pill>
            )}
          </p>
          <p className="flex items-center gap-3">
            Mailgun email{" "}
            {settings?.mailgunConfigured ? (
              <Pill>CONFIGURED</Pill>
            ) : (
              <Pill tone="warning">NOT CONFIGURED</Pill>
            )}
          </p>
          <p className="text-muted">
            Keys are set through server environment variables and are never
            shown or edited here.
          </p>
        </div>
      </Card>

      <Card>
        <h2 className="text-[17px] font-bold">Site content</h2>
        <form onSubmit={submit} className="mt-4 flex flex-col gap-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className={labelCls}>Brand name</label>
              <input className={inputCls} value={brandName} disabled={isSupport}
                onChange={(e) => setBrandName(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>Support email</label>
              <input className={inputCls} type="email" value={supportEmail} disabled={isSupport}
                onChange={(e) => setSupportEmail(e.target.value)} />
            </div>
          </div>

          <h3 className="mt-2 font-bold">Hero</h3>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className={labelCls}>Badge</label>
              <input className={inputCls} value={heroBadge} disabled={isSupport}
                onChange={(e) => setHeroBadge(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>Title</label>
              <input className={inputCls} value={heroTitle} disabled={isSupport}
                onChange={(e) => setHeroTitle(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>Subtitle</label>
              <textarea className={`${inputCls} h-20 py-2`} value={heroSubtitle} disabled={isSupport}
                onChange={(e) => setHeroSubtitle(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>Trusted-by line</label>
              <input className={inputCls} value={heroTrustedBy} disabled={isSupport}
                onChange={(e) => setHeroTrustedBy(e.target.value)} />
            </div>
          </div>

          <h3 className="mt-2 font-bold">Hero metrics</h3>
          <div className="flex flex-col gap-3">
            {metrics.map((m, i) => (
              <div key={i} className="grid gap-3 md:grid-cols-3">
                <input className={inputCls} placeholder="Label" value={m.label} disabled={isSupport}
                  onChange={(e) => {
                    const next = [...metrics];
                    next[i] = { ...next[i], label: e.target.value };
                    setMetrics(next);
                  }} />
                <input className={inputCls} placeholder="Value" value={m.value} disabled={isSupport}
                  onChange={(e) => {
                    const next = [...metrics];
                    next[i] = { ...next[i], value: e.target.value };
                    setMetrics(next);
                  }} />
                <input className={inputCls} placeholder="Sub" value={m.sub} disabled={isSupport}
                  onChange={(e) => {
                    const next = [...metrics];
                    next[i] = { ...next[i], sub: e.target.value };
                    setMetrics(next);
                  }} />
              </div>
            ))}
            {metrics.length === 0 && (
              <p className="text-muted">No metrics configured.</p>
            )}
          </div>

          <h3 className="mt-2 font-bold">Feature cards</h3>
          <div className="flex flex-col gap-3">
            {features.map((f, i) => (
              <div key={i} className="grid gap-3 md:grid-cols-2">
                <input className={inputCls} placeholder="Title" value={f.title} disabled={isSupport}
                  onChange={(e) => {
                    const next = [...features];
                    next[i] = { ...next[i], title: e.target.value };
                    setFeatures(next);
                  }} />
                <input className={inputCls} placeholder="Text" value={f.text} disabled={isSupport}
                  onChange={(e) => {
                    const next = [...features];
                    next[i] = { ...next[i], text: e.target.value };
                    setFeatures(next);
                  }} />
              </div>
            ))}
            {features.length === 0 && (
              <p className="text-muted">No feature cards configured.</p>
            )}
          </div>

          {!isSupport && (
            <div className="flex items-center gap-3">
              <PrimaryButton type="submit" disabled={busy}>
                {busy ? "Saving…" : "Save settings"}
              </PrimaryButton>
              {saved && <span className="text-success">Saved ✓</span>}
            </div>
          )}
        </form>
      </Card>
    </div>
  );
}
