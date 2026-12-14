"use client";
export type DonutSlice = { label: string; value: number; color: string };
export default function Donut({ slices, size = 180 }: { slices: DonutSlice[]; size?: number }) {
  const total = slices.reduce((a, s) => a + s.value, 0);
  if (!total) return <p className="text-sm text-muted">No data yet.</p>;
  const r = 70; const c = 2 * Math.PI * r; let off = 0;
  return (
    <div className="flex items-center gap-4">
      <svg width={size} height={size} viewBox="0 0 180 180" role="img" aria-label="Distribution chart">
        <circle cx="90" cy="90" r={r} fill="none" stroke="#1c2f47" strokeWidth="26" />
        {slices.map((s) => {
          const len = (s.value / total) * c;
          const el = (<circle key={s.label} cx="90" cy="90" r={r} fill="none" stroke={s.color} strokeWidth="26" strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-off} transform="rotate(-90 90 90)" />);
          off += len; return el;
        })}
        <text x="90" y="88" textAnchor="middle" fill="#e8f1fa" fontSize="22" fontWeight="700">{total}</text>
        <text x="90" y="108" textAnchor="middle" fill="#8fa8bf" fontSize="11">total</text>
      </svg>
      <ul className="space-y-1.5 text-sm">
        {slices.map((s) => (<li key={s.label} className="flex items-center gap-2"><span className="h-3 w-3 rounded-sm" style={{ background: s.color }} /><span className="text-muted">{s.label}</span><span className="font-semibold">{s.value}</span></li>))}
      </ul>
    </div>
  );
}
