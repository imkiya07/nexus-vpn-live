"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { ErrorBox, Pill, PrimaryButton, inputCls, labelCls } from "@/components/ui";
import { api, ApiError } from "@/lib/api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api.forgotPassword(email);
      setSent(true);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Something went wrong. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell
      title="Forgot password"
      sub="We will email you a reset link if an account exists for that address."
    >
      {sent ? (
        <div className="flex flex-col gap-4">
          <Pill>Request received</Pill>
          <p className="text-muted">
            If an account exists for {email}, a password reset link is on its
            way. The link expires after 1 hour.
          </p>
          <Link href="/login" className="text-cyan hover:underline">
            Back to log in
          </Link>
        </div>
      ) : (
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
          <PrimaryButton type="submit" disabled={busy}>
            {busy ? "Sending…" : "Send reset link"}
          </PrimaryButton>
          <Link href="/login" className="text-cyan hover:underline">
            Back to log in
          </Link>
        </form>
      )}
    </AuthShell>
  );
}
