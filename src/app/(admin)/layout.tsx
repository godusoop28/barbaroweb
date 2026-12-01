"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { SessionProvider, useSession } from "@/providers/session";
import { NAVIGATION } from "@/config/navigation";
import { LoadingSkeleton } from "@/components/ui/feedback";
import { AccessDenied } from "@/components/layout/access-denied";

function RouteGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { can, loading, me } = useSession();
  if (loading || !me) return <LoadingSkeleton rows={8} />;
  const item = NAVIGATION.flatMap((s) => s.items).find((i) => pathname === i.href || pathname.startsWith(i.href + "/"));
  if (item && !can(...item.any)) return <AccessDenied />;
  return <>{children}</>;
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <AppShell>
        <RouteGuard>{children}</RouteGuard>
      </AppShell>
    </SessionProvider>
  );
}
