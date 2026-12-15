import type { ReactNode } from "react";
import Link from "next/link";

export function Wordmark({ size = 22 }: { size?: number }) {
  return (
    <span className="font-bold text-ink" style={{ fontSize: size }}>
      ◈ Biku <span className="text-cyan">VPN</span>
    </span>
  );
}

export function Pill({
  children,
  tone = "success",
  className = "",
}: {
  children: ReactNode;
  tone?: "success" | "warning" | "admin" | "badge" | "neutral";
  className?: string;
}) {
  const tones: Record<string, string> = {
    success: "bg-success-bg text-success",
    warning: "bg-warning-bg text-warning",
    admin: "bg-admin-bg text-admin-text",
    badge: "bg-badge text-cyan",
    neutral: "bg-secondary-btn text-muted",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-1 text-[11px] font-bold uppercase tracking-wide ${tones[tone]} ${className}`}
      style={{ minHeight: 29 }}
    >
      {children}
    </span>
  );
}

export function Card({
  children,
  className = "",
  elevated = false,
}: {
  children: ReactNode;
  className?: string;
  elevated?: boolean;
}) {
  return (
    <div
      className={`${elevated ? "bg-elevated" : "bg-card"} rounded-[18px] p-5 shadow-sm ${className}`}
    >
      {children}
    </div>
  );
}

export function PrimaryButton({
  children,
  href,
  onClick,
  disabled,
  type,
  className = "",
}: {
  children: ReactNode;
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
  type?: "button" | "submit";
  className?: string;
}) {
  const cls = `inline-flex h-10 items-center justify-center rounded-full bg-primary px-4 text-[13px] font-semibold text-white shadow-sm transition hover:bg-[#1D4ED8] disabled:opacity-50 ${className}`;
  if (href) return <Link href={href} className={cls}>{children}</Link>;
  return <button onClick={onClick} disabled={disabled} type={type} className={cls}>{children}</button>;
}

export function SecondaryButton({
  children,
  href,
  onClick,
  disabled,
  type,
  className = "",
}: {
  children: ReactNode;
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
  type?: "button" | "submit";
  className?: string;
}) {
  const cls = `inline-flex h-10 items-center justify-center rounded-full border border-slate-300 bg-secondary-btn px-4 text-[13px] font-semibold text-ink transition hover:brightness-105 disabled:opacity-50 ${className}`;
  if (href) return <Link href={href} className={cls}>{children}</Link>;
  return <button onClick={onClick} disabled={disabled} type={type} className={cls}>{children}</button>;
}

export function Loading({ text, label }: { text?: string; label?: string }) {
  const shown = text ?? label ?? "Loading…";
  return (
    <div className="flex items-center gap-3 py-8 text-muted">
      <span className="inline-block h-6 w-6 animate-spin rounded-full border-[3px] border-secondary-btn border-t-primary" />
      <span className="text-sm">{shown}</span>
    </div>
  );
}

export function EmptyState({ title, body }: { title: string; body?: string }) {
  return (
    <div className="rounded-[18px] border border-line bg-card p-6 text-center shadow-sm">
      <p className="font-bold">{title}</p>
      {body ? <p className="mt-1 text-sm text-muted">{body}</p> : null}
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-[18px] border border-line bg-card p-4 shadow-sm">
      <p className="font-bold">Something went wrong</p>
      <p className="mt-1 text-sm text-muted">{message}</p>
      {onRetry ? <div className="mt-3"><PrimaryButton onClick={onRetry}>Try again</PrimaryButton></div> : null}
    </div>
  );
}

export function StatusPillForSubscription({ status }: { status: string }) {
  const s = status.toLowerCase();
  if (s === "active") return <Pill tone="success">Active</Pill>;
  if (s === "canceled" || s === "cancelled") return <Pill tone="warning">Canceled</Pill>;
  if (s === "expired") return <Pill tone="warning">Expired</Pill>;
  if (s === "past_due") return <Pill tone="warning">Past due</Pill>;
  if (s === "pending" || s === "pending_cancellation") return <Pill tone="warning">Pending</Pill>;
  if (s === "paused") return <Pill tone="neutral">Paused</Pill>;
  if (s === "trialing") return <Pill tone="badge">Trial</Pill>;
  return <Pill tone="neutral">{status}</Pill>;
}

export const inputCls = "w-full rounded-[12px] border border-secondary-btn bg-page px-3 py-2.5 text-sm text-ink placeholder:text-muted";
export const labelCls = "mb-1 block text-[13px] font-semibold text-muted";
