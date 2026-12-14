"use client";
import { useEffect, useState } from "react";
type T = { id: number; message: string; kind: string };
export default function Toasts() {
  const [items, setItems] = useState<T[]>([]);
  useEffect(() => {
    let id = 0;
    const on = (e: Event) => {
      const d = (e as CustomEvent).detail as { message: string; kind: string };
      const item = { id: ++id, message: d.message, kind: d.kind };
      setItems((p) => [...p, item]);
      setTimeout(() => setItems((p) => p.filter((x) => x.id !== item.id)), 4500);
    };
    window.addEventListener("biku-toast", on);
    return () => window.removeEventListener("biku-toast", on);
  }, []);
  return (
    <div className="fixed bottom-4 right-4 z-[100] space-y-2" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={`rounded-xl border px-4 py-3 text-sm shadow-lg ${t.kind === "error" ? "border-red-500/40 bg-[#2a1015] text-red-200" : "border-line bg-card text-ink"}`}>{t.message}</div>
      ))}
    </div>
  );
}
