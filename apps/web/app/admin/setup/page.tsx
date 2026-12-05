"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";
import { ErrorBox, PrimaryButton, inputCls, labelCls } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { useAdminAuth } from "@/context/AdminAuthContext";

export default function AdminSetupPage() {
  const router = useRouter();
  const { setSession } = useAdminAuth();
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
      const res = await api.adminSetup({ name, email, password });
      setSession(res.token, res.admin);
      router.push("/admin");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Setup failed. An admin may already exist.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell
      title="Set up the admin console"
      sub="No admin account exists yet. Create the first administrator."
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
            placeholder="admin@example.com"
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
          {busy ? "Creating…" : "Create admin account"}
        </PrimaryButton>
      </form>
    </AuthShell>
  );
}
