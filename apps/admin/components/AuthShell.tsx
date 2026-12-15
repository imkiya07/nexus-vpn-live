import type { ReactNode } from "react";
import Link from "next/link";
import { Wordmark } from "./ui";
export function AuthShell({
  title,
  sub,
  children,
}: {
  title: string;
  sub?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-page px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <Link href="/">
            <Wordmark />
          </Link>
        </div>
        <div className="rounded-[18px] bg-card p-6 shadow-sm">
          <h1 className="text-[22px] font-bold">{title}</h1>
          {sub && <p className="mt-1 text-muted">{sub}</p>}
          <div className="mt-5">{children}</div>
        </div>
      </div>
    </div>
  );
}
