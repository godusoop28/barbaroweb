"use client";

import * as React from "react";
import { AuthLayout } from "@/components/layout/auth-layout";
import { Button } from "@/components/ui/button";

export default function SessionExpiredPage() {
  const go = async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    const next = new URLSearchParams(window.location.search).get("next");
    window.location.assign(`/login${next && next.startsWith("/") && !next.startsWith("//") ? `?next=${encodeURIComponent(next)}` : ""}`);
  };
  return (
    <AuthLayout title="Tu sesión expiró" subtitle="Por seguridad, la sesión se cierra después de un tiempo o cuando cambian tus permisos.">
      <Button className="w-full" size="lg" onClick={go}>Iniciar sesión de nuevo</Button>
    </AuthLayout>
  );
}
