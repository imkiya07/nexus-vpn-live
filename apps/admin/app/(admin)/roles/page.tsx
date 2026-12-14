"use client";
export default function RolesPage() {
  const rows = [
    { area: "Users", admin: "Allowed", support: "Read-only" },
    { area: "Servers", admin: "Allowed", support: "Read-only" },
    { area: "Payments", admin: "Allowed", support: "Read-only" },
    { area: "Settings", admin: "Allowed", support: "Read-only" },
    { area: "Plans & Coupons", admin: "Allowed", support: "Read-only" },
    { area: "Audit Logs", admin: "Allowed", support: "Read-only" },
  ];
  return (
    <div className="space-y-6 p-4 lg:p-6">
      <div><h1 className="text-2xl font-bold">Admin Roles</h1><p className="text-sm text-muted">Biku has two real admin roles. There is no role switcher here — roles are set when an admin account is created, and the API enforces them (support write endpoints return 403).</p></div>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-2xl border border-line bg-card p-5"><h3 className="font-bold">Super Admin <span className="ml-1 rounded-full bg-green-500/20 px-2 py-0.5 text-xs font-semibold text-green-400">admin</span></h3><p className="mt-1 text-sm text-muted">Full read and write access to every section of this console, including granting and revoking premium, managing plans, coupons, servers and settings.</p></div>
        <div className="rounded-2xl border border-line bg-card p-5"><h3 className="font-bold">Support <span className="ml-1 rounded-full bg-primary/20 px-2 py-0.5 text-xs font-semibold text-primary">support</span></h3><p className="mt-1 text-sm text-muted">Read-only access. Support admins can view users, servers, payments and settings, but cannot change anything — the API rejects their write requests.</p></div>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-line bg-card"><table className="w-full min-w-[480px] text-sm"><thead><tr className="text-left text-muted"><th className="px-4 py-3">Area</th><th className="px-4 py-3">Super Admin</th><th className="px-4 py-3">Support</th></tr></thead><tbody>{rows.map((r) => (<tr key={r.area} className="border-t border-line"><td className="px-4 py-3 font-semibold">{r.area}</td><td className="px-4 py-3 text-green-400">{r.admin}</td><td className="px-4 py-3 text-muted">{r.support}</td></tr>))}</tbody></table></div>
    </div>
  );
}
