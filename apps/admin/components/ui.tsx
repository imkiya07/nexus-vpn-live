import type { ReactNode } from "react";
import Link from "next/link";

export function Wordmark({ size = 22 }: { size?: number }) {
  return (
    <span className="font-bold text-ink" style={{ fontSize: size }}>
      ◈ NEXUS <span className="text-cyan">VPN</span>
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
      className={`${elevated ? "bg-elevated" : "bg-card"} rounded-[14px] p-5 ${className}`}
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
  const cls = `inline-flex h-10 items-center justify-center rounded-[14px] bg-primary px-4 text-[13px] font-bold text-ink transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 ${className}`;
  if (href)
    return (
      <Link href={href} className={cls}>
        {children}
      </Link>
    );
  return (
    <button type={type ?? "button"} onClick={onClick} disabled={disabled} className={cls}>
      {children}
    </button>
  );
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
  const cls = `inline-flex h-10 items-center justify-center rounded-[14px] bg-secondary-btn px-4 text-[13px] font-bold text-ink transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 ${className}`;
  if (href)
    return (
      <Link href={href} className={cls}>
        {children}
      </Link>
    );
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={cls}>
      {children}
    </button>
  );
}

export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 py-10 text-muted">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-secondary-btn border-t-primary" />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({
  title,
  text,
}: {
  title: string;
  text?: string;
}) {
  return (
    <div className="rounded-[14px] bg-card p-8 text-center">
      <p className="text-[15px] font-bold text-ink">{title}</p>
      {text && <p className="mt-1 text-muted">{text}</p>}
    </div>
  );
}

export function ErrorBox({ message }: { message: string }) {
  return (
    <div className="rounded-[14px] bg-warning-bg px-4 py-3 text-warning">
      {message}
    </div>
  );
}

export function StatusPillForSubscription(status: string | null | undefined) {
  if (!status || status === "none") return <Pill tone="neutral">FREE PLAN</Pill>;
  if (status === "active" || status === "trialing") return <Pill>PREMIUM ACTIVE</Pill>;
  if (status === "past_due") return <Pill tone="warning">PAST DUE</Pill>;
  return <Pill tone="neutral">{status.toUpperCase()}</Pill>;
}

export const inputCls =
  "h-10 w-full rounded-[14px] border border-secondary-btn bg-page px-3 text-[13px] text-ink placeholder:text-muted";
export const labelCls =
  "mb-1 block text-[11px] font-bold uppercase tracking-wide text-muted";
