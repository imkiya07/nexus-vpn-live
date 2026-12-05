"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { setToken, ADMIN_TOKEN_KEY } from "@/lib/api";
import type { AdminUser } from "@/lib/types";

const ADMIN_USER_KEY = "nexus_admin_user";

interface AdminAuthState {
  admin: AdminUser | null;
  loading: boolean;
  isSupport: boolean;
  setSession: (token: string, admin: AdminUser) => void;
  logout: () => void;
}

const AdminAuthContext = createContext<AdminAuthState | null>(null);

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      const token = window.localStorage.getItem(ADMIN_TOKEN_KEY);
      const raw = window.localStorage.getItem(ADMIN_USER_KEY);
      if (token && raw) setAdmin(JSON.parse(raw) as AdminUser);
    } catch {
      /* ignore */
    }
    setLoading(false);
  }, []);

  const setSession = useCallback((token: string, next: AdminUser) => {
    setToken(ADMIN_TOKEN_KEY, token);
    window.localStorage.setItem(ADMIN_USER_KEY, JSON.stringify(next));
    setAdmin(next);
  }, []);

  const logout = useCallback(() => {
    setToken(ADMIN_TOKEN_KEY, null);
    window.localStorage.removeItem(ADMIN_USER_KEY);
    setAdmin(null);
  }, []);

  return (
    <AdminAuthContext.Provider
      value={{
        admin,
        loading,
        isSupport: admin?.role === "support",
        setSession,
        logout,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth(): AdminAuthState {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error("useAdminAuth must be used inside AdminAuthProvider");
  return ctx;
}
