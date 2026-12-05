"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";
import { ErrorBox, PrimaryButton, inputCls, labelCls } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await login(email, password);
      router.push("/portal");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Login failed. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell title="Log in" sub="Welcome back to NEXUS VPN.">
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
            placeholder="you@example.com"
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
          {busy ? "Logging in…" : "Log in"}
        </PrimaryButton>
        <div className="flex justify-between text-muted">
          <Link href="/forgot-password" className="text-cyan hover:underline">
            Forgot password?
          </Link>
          <span>
            New here?{" "}
            <Link href="/signup" className="text-cyan hover:underline">
              Sign up
            </Link>
          </span>
        </div>
      </form>
    </AuthShell>
  );
}
