"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";
import { ErrorBox, PrimaryButton, inputCls, labelCls } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";

export default function SignupPage() {
  const router = useRouter();
  const { signup } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setBusy(true);
    try {
      await signup(name, email, password);
      router.push("/portal");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Signup failed. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell
      title="Create your account"
      sub="Start free — no card required."
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        {error && <ErrorBox message={error} />}
        <div>
          <label className={labelCls} htmlFor="name">Name</label>
          <input
            id="name"
            required
            className={inputCls}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
          />
        </div>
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
            minLength={8}
            className={inputCls}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
          />
        </div>
        <PrimaryButton type="submit" disabled={busy}>
          {busy ? "Creating account…" : "Create free account"}
        </PrimaryButton>
        <p className="text-center text-muted">
          Already have an account?{" "}
          <Link href="/login" className="text-cyan hover:underline">
            Log in
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
