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
  return <button type={type ?? "button"} onClick={onClick} disabled={disabled} className={cls}>{children}</button>;
}

export function SecondaryButton({
  children,
  href,
  onClick,
  disabled,
  className = "",
}: {
  children: ReactNode;
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  const cls = `inline-flex h-10 items-center justify-center rounded-full border border-slate-300 bg-secondary-btn px-4 text-[13px] font-semibold text-ink transition hover:brightness-105 disabled:opacity-50 ${className}`;
  if (href) return <Link href={href} className={cls}>{children}</Link>;
  return <button type="button" onClick={onClick} disabled={disabled} className={cls}>{children}</button>;
}

export function Loading({ text, label }: { text?: string; label?: string }) {
  const shown = text ?? label ?? "Loading…";
  return (
    <div className="flex items-center gap-3 py-10 text-muted">
      <span className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-secondary-btn border-t-primary" />
      <span>{shown}</span>
    </div>
  );
}

export function EmptyState({ title, text, body }: { title: string; text?: string; body?: string }) {
  const shown = text ?? body;
  return (
    <div className="rounded-[18px] border border-line bg-card p-8 text-center shadow-sm">
      <p className="text-[15px] font-bold text-ink">{title}</p>
      {shown ? <p className="mt-1 text-muted">{shown}</p> : null}
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div>
      <div className="rounded-[18px] bg-warning-bg px-4 py-3 text-warning">{message}</div>
      {onRetry ? <div className="mt-3"><PrimaryButton onClick={onRetry}>Try again</PrimaryButton></div> : null}
    </div>
  );
}

export function StatusPillForSubscription(statusOrProps: string | null | undefined | { status: string }) {
  const status = typeof statusOrProps === "string" ? statusOrProps : statusOrProps?.status ?? null;
  if (!status || status === "none") return <Pill tone="neutral">FREE PLAN</Pill>;
  if (status === "active" || status === "trialing") return <Pill tone="success">PREMIUM ACTIVE</Pill>;
  if (status === "past_due") return <Pill tone="warning">PAST DUE</Pill>;
  return <Pill tone="neutral">{status.toUpperCase()}</Pill>;
}

export const inputCls = "w-full rounded-[12px] border border-secondary-btn bg-page px-3 py-2.5 text-sm text-ink placeholder:text-muted";
export const labelCls = "mb-1 block text-[13px] font-semibold text-muted";
