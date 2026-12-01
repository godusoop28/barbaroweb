"use client";

import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, authPost } from "@/lib/api";
import type { Me } from "@/types/api";

type SessionCtx = { me?: Me; loading: boolean; can: (...perms: string[]) => boolean; canAll: (...perms: string[]) => boolean; logout: () => Promise<void>; refresh: () => void };

const Ctx = React.createContext<SessionCtx | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const qc = useQueryClient();
  const { data, isLoading, refetch } = useQuery({ queryKey: ["me"], queryFn: () => api<Me>("/auth/me"), staleTime: 60_000 });
  const perms = React.useMemo(() => new Set(data?.permissions ?? []), [data]);
  const value = React.useMemo<SessionCtx>(() => ({
    me: data,
    loading: isLoading,
    can: (...p) => p.some((x) => perms.has(x)),
    canAll: (...p) => p.every((x) => perms.has(x)),
    logout: async () => {
      await authPost("logout").catch(() => undefined);
      qc.clear();
      window.location.assign("/login");
    },
    refresh: () => void refetch(),
  }), [data, isLoading, perms, qc, refetch]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession() {
  const c = React.useContext(Ctx);
  if (!c) throw new Error("useSession debe usarse dentro de SessionProvider");
  return c;
}

/** Muestra el contenido sólo con permiso. La API valida igualmente cada operación. */
export function PermissionGuard({ any, all, children, fallback = null }: { any?: string[]; all?: string[]; children: React.ReactNode; fallback?: React.ReactNode }) {
  const { can, canAll, loading } = useSession();
  if (loading) return null;
  if (any && !can(...any)) return <>{fallback}</>;
  if (all && !canAll(...all)) return <>{fallback}</>;
  return <>{children}</>;
}
