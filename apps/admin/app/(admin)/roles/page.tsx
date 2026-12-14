"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { AdminUserRecord, RolePermissionMatrix } from "@/lib/types";
import { useAdminAuth } from "@/context/AdminAuthContext";
import { toast } from "@/lib/toast";
import { Card, EmptyState, ErrorBox, Loading, Pill, PrimaryButton, SecondaryButton, inputCls, labelCls } from "@/components/ui";

const ROLE_LABELS: Record<string, string> = {
  admin: "Super Admin",
  support: "Support",
  finance: "Finance",
  server_manager: "Server Manager",
  analyst: "Analyst",
};

const NEXT_LEVEL: Record<string, string> = { write: "read", read: "none", none: "write" };

function levelLabel(level: string) {
  return level === "write" ? "Allowed (write)" : level === "read" ? "Allowed (read)" : "Restricted";
}

export default function AdminRolesPage() {
  const { admin } = useAdminAuth();
  const isSuperAdmin = admin?.role === "admin";
  const [matrix, setMatrix] = useState<RolePermissionMatrix | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [previewRole, setPreviewRole] = useState<string>("");
  const [adminUsers, setAdminUsers] = useState<AdminUserRecord[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState("support");

  async function load() {
    setLoading(true);
    setError("");
    try {
      setMatrix(await api.adminRolePermissions());
      setAdminUsers(await api.adminAdminUsers());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load roles");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    setPreviewRole(window.localStorage.getItem("biku-role-preview") ?? "");
  }, []);

  function changePreview(role: string) {
    setPreviewRole(role);
    if (role) window.localStorage.setItem("biku-role-preview", role);
    else window.localStorage.removeItem("biku-role-preview");
    window.dispatchEvent(new Event("biku-role-preview"));
  }

  async function togglePermission(role: string, module: string, level: string) {
    if (!isSuperAdmin) {
      toast("Only a Super Admin can change role permissions", "error");
      return;
    }
    const next = NEXT_LEVEL[level] ?? "read";
    try {
      await api.setRolePermission(role, module, next);
      toast(`Permission saved: ${ROLE_LABELS[role] ?? role} — ${module} is now ${next}`);
      load();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Save failed", "error");
    }
  }

  async function createAdminUser() {
    try {
      await api.createAdminUser({ name: newName, email: newEmail, password: newPassword, role: newRole });
      toast("Admin user created");
      setShowCreate(false);
      setNewName("");
      setNewEmail("");
      setNewPassword("");
      setNewRole("support");
      load();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Create failed", "error");
    }
  }

  const levelOf = (role: string, module: string) =>
    matrix?.permissions.find((p) => p.role === role && p.module === module)?.level ?? "none";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Admin Roles</h1>
        <p className="text-sm text-muted">Role-based access control. The API enforces these permissions server-side.</p>
      </div>
      {error ? <ErrorBox message={error} /> : null}
      <Card className="space-y-2 p-5">
        <h2 className="text-lg font-semibold">Active Role Preview</h2>
        <p className="text-sm text-muted">
          Preview only: switching the view below changes what the sidebar shows for that role. Real enforcement stays server-side — this does not change your own permissions.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <select className={inputCls} value={previewRole} onChange={(e) => changePreview(e.target.value)}>
            <option value="">No preview (my real role: {ROLE_LABELS[admin?.role ?? ""] ?? admin?.role})</option>
            {(matrix?.roles ?? Object.keys(ROLE_LABELS)).map((r) => (
              <option key={r} value={r}>Preview as {ROLE_LABELS[r] ?? r}</option>
            ))}
          </select>
          {previewRole ? <SecondaryButton onClick={() => changePreview("")}>Exit preview</SecondaryButton> : null}
        </div>
      </Card>
      {loading || !matrix ? (
        <Loading label="Loading roles..." />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs uppercase tracking-wide text-muted">
                <th className="px-4 py-3">Role</th>
                {matrix.modules.map((m) => (
                  <th key={m} className="px-4 py-3 capitalize">{m}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {matrix.roles.map((role) => (
                <tr key={role} className={`border-b border-line last:border-0 ${previewRole === role ? "bg-primary/5" : ""}`}>
                  <td className="px-4 py-3 font-medium">
                    {ROLE_LABELS[role] ?? role}
                    {previewRole === role ? <span className="ml-2 text-xs text-muted">(previewing)</span> : null}
                  </td>
                  {matrix.modules.map((m) => {
                    const level = levelOf(role, m);
                    return (
                      <td key={m} className="px-4 py-3">
                        <button disabled={!isSuperAdmin} title={isSuperAdmin ? "Click to cycle write → read → none" : "Only a Super Admin can change permissions"} onClick={() => togglePermission(role, m, level)}>
                          <Pill tone={level === "none" ? "warning" : "success"}>{levelLabel(level)}</Pill>
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          {!isSuperAdmin ? <p className="px-4 py-3 text-xs text-muted">You are signed in as {ROLE_LABELS[admin?.role ?? ""] ?? admin?.role}. Only a Super Admin can change these permissions.</p> : <p className="px-4 py-3 text-xs text-muted">Click a pill to cycle its level (write → read → none). Changes save to the API immediately.</p>}
        </Card>
      )}
      <Card className="p-5">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-semibold">Admin Users</h2>
          {isSuperAdmin ? <div className="ml-auto"><PrimaryButton onClick={() => setShowCreate(true)}>Add Admin User</PrimaryButton></div> : null}
        </div>
        {adminUsers.length === 0 ? (
          <EmptyState title="No admin users" text="No admin accounts found." />
        ) : (
          <div className="mt-4 divide-y divide-line">
            {adminUsers.map((u) => (
              <div key={u.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{u.name}</div>
                  <div className="text-xs text-muted">{u.email} · Joined {new Date(u.createdAt).toLocaleDateString()}</div>
                </div>
                <Pill>{ROLE_LABELS[u.role] ?? u.role}</Pill>
              </div>
            ))}
          </div>
        )}
      </Card>
      {showCreate ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <Card className="w-full max-w-md space-y-4 p-6">
            <h2 className="text-lg font-semibold">Add Admin User</h2>
            <div>
              <label className={labelCls}>Full Name</label>
              <input className={inputCls} value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Alex Admin" />
            </div>
            <div>
              <label className={labelCls}>Email</label>
              <input className={inputCls} type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="alex@example.com" />
            </div>
            <div>
              <label className={labelCls}>Password</label>
              <input className={inputCls} type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="At least 8 characters" />
            </div>
            <div>
              <label className={labelCls}>Role</label>
              <select className={inputCls} value={newRole} onChange={(e) => setNewRole(e.target.value)}>
                {Object.keys(ROLE_LABELS).map((r) => (
                  <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <SecondaryButton onClick={() => setShowCreate(false)}>Cancel</SecondaryButton>
              <PrimaryButton onClick={createAdminUser} disabled={!newName || !newEmail || newPassword.length < 8}>Create admin user</PrimaryButton>
            </div>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
