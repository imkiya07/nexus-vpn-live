"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";
import { ErrorBox, PrimaryButton, inputCls, labelCls } from "@/components/ui";
import { api, ApiError } from "@/lib/api";

function ResetForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(
    token ? null : "This reset link is missing its token. Request a new link.",
  );
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setBusy(true);
    try {
      await api.resetPassword(token, password);
      setDone(true);
      setTimeout(() => router.push("/login"), 1200);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Reset failed. The link may have expired.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-success">
          Password updated. Redirecting you to log in…
        </p>
        <Link href="/login" className="text-cyan hover:underline">
          Go to log in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {error && <ErrorBox message={error} />}
      <div>
        <label className={labelCls} htmlFor="password">New password</label>
        <input
          id="password"
          type="password"
          required
          minLength={8}
          className={inputCls}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="At least 8 characters"
        />
      </div>
      <PrimaryButton type="submit" disabled={busy || !token}>
        {busy ? "Updating…" : "Set new password"}
      </PrimaryButton>
      <Link href="/forgot-password" className="text-cyan hover:underline">
        Request a new reset link
      </Link>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthShell title="Reset password" sub="Choose a new password for your account.">
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <ResetForm />
      </Suspense>
    </AuthShell>
  );
}
