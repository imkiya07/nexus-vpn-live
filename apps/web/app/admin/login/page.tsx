"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";
import { ErrorBox, PrimaryButton, inputCls, labelCls } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { useAdminAuth } from "@/context/AdminAuthContext";

export default function AdminLoginPage() {
  const router = useRouter();
  const { setSession, admin } = useAdminAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (admin) {
      router.replace("/admin");
      return;
    }
    api
      .adminState()
      .then((s) => {
        if (s.setupRequired) router.replace("/admin/setup");
      })
      .catch(() => undefined);
  }, [admin, router]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await api.adminLogin({ email, password });
      setSession(res.token, res.admin);
      router.push("/admin");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Admin login failed.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell title="Admin log in" sub="NEXUS VPN Admin Control Center.">
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        {error && <ErrorBox message={error} />}
        <div>
          <label className={labelCls} htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            required
            className={inputCls}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@example.com"
          />
        </div>
        <div>
          <label className={labelCls} htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            required
            className={inputCls}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Your password"
          />
        </div>
        <PrimaryButton type="submit" disabled={busy}>
          {busy ? "Logging in…" : "Log in to console"}
        </PrimaryButton>
        <Link href="/" className="text-center text-cyan hover:underline">
          Back to website
        </Link>
      </form>
    </AuthShell>
  );
}
