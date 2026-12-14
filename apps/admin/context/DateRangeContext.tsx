"use client";
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
export type RangeKey = "today" | "7d" | "30d" | "90d" | "custom";
export function dayKey(d: Date) { return d.toISOString().slice(0, 10); }
export function startOfDay(d: Date) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
export function endOfDay(d: Date) { const x = new Date(d); x.setHours(23, 59, 59, 999); return x; }
export function inRange(iso: string | undefined | null, start: Date, end: Date) {
  if (!iso) return false;
  const t = new Date(iso).getTime();
  return !Number.isNaN(t) && t >= start.getTime() && t <= end.getTime();
}
type Ctx = { range: RangeKey; setRange: (r: RangeKey) => void; customStart: string; setCustomStart: (s: string) => void; customEnd: string; setCustomEnd: (s: string) => void; start: Date; end: Date; prevStart: Date; prevEnd: Date; label: string; };
const Ctx = createContext<Ctx | null>(null);
export function DateRangeProvider({ children }: { children: ReactNode }) {
  const [range, setRange] = useState<RangeKey>("30d");
  const todayStr = dayKey(new Date());
  const [customStart, setCustomStart] = useState(() => { const d = new Date(); d.setDate(d.getDate() - 29); return dayKey(d); });
  const [customEnd, setCustomEnd] = useState(todayStr);
  const value = useMemo<Ctx>(() => {
    const now = new Date();
    let start: Date; let end: Date; let label: string;
    if (range === "today") { start = startOfDay(now); end = endOfDay(now); label = "Today"; }
    else if (range === "custom") { start = startOfDay(new Date(customStart + "T00:00:00")); end = endOfDay(new Date(customEnd + "T00:00:00")); label = `${customStart} to ${customEnd}`; }
    else { const days = range === "7d" ? 7 : range === "90d" ? 90 : 30; start = startOfDay(now); start.setDate(start.getDate() - (days - 1)); end = endOfDay(now); label = `Last ${days} Days`; }
    const span = end.getTime() - start.getTime();
    const prevEnd = new Date(start.getTime() - 1);
    const prevStart = new Date(prevEnd.getTime() - span);
    return { range, setRange, customStart, setCustomStart, customEnd, setCustomEnd, start, end, prevStart, prevEnd, label };
  }, [range, customStart, customEnd]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export function useDateRange() { const c = useContext(Ctx); if (!c) throw new Error("useDateRange must be used inside DateRangeProvider"); return c; }
