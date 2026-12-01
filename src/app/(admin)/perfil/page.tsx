"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, ApiError, authPost } from "@/lib/api";
import { PageHeader } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Alert, Card, KeyValue } from "@/components/ui/feedback";
import { useSession } from "@/providers/session";

export default function ProfilePage() {
  const { me } = useSession();
  const qc = useQueryClient();
  const [p, setP] = React.useState({ fullName: me?.fullName ?? "", phone: me?.phone ?? "" });
  const [pw, setPw] = React.useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [pwError, setPwError] = React.useState<string | null>(null);
  React.useEffect(() => { if (me) setP({ fullName: me.fullName, phone: me.phone ?? "" }); }, [me]);
  const profile = useMutation({ mutationFn: () => api("/auth/me", { method: "PATCH", body: { fullName: p.fullName, phone: p.phone || null } }), onSuccess: () => { qc.invalidateQueries({ queryKey: ["me"] }); toast.success("Perfil actualizado"); } });
  const change = useMutation({
    mutationFn: () => authPost("change-password", { currentPassword: pw.currentPassword, newPassword: pw.newPassword }),
    meta: { silent: true },
    onSuccess: () => { setPw({ currentPassword: "", newPassword: "", confirm: "" }); qc.invalidateQueries({ queryKey: ["me"] }); toast.success("Contraseña actualizada", { description: "Se cerraron tus otras sesiones." }); },
    onError: (e: ApiError) => setPwError(e.message),
  });
  return (
    <>
      <PageHeader title="Mi perfil" />
      {me?.mustChangePassword && <Alert tone="warning" className="mb-5" title="Cambia tu contraseña temporal">Por seguridad, define una contraseña personal.</Alert>}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Datos personales" actions={<Button loading={profile.isPending} onClick={() => profile.mutate()}>Guardar</Button>}>
          <div className="space-y-4 p-5">
            <Field label="Nombre completo"><Input value={p.fullName} onChange={(e) => setP({ ...p, fullName: e.target.value })} /></Field>
            <Field label="Teléfono"><Input value={p.phone} onChange={(e) => setP({ ...p, phone: e.target.value })} /></Field>
            <dl className="grid grid-cols-2 gap-4"><KeyValue label="Correo" value={me?.email} /><KeyValue label="Roles" value={me?.roles.join(", ")} /></dl>
          </div>
        </Card>
        <Card title="Cambiar contraseña" description="Mínimo 10 caracteres con letras y números.">
          <form id="contrasena" className="space-y-4 p-5" onSubmit={(e) => {
            e.preventDefault(); setPwError(null);
            if (pw.newPassword !== pw.confirm) return setPwError("Las contraseñas no coinciden.");
            change.mutate();
          }}>
            {pwError && <Alert tone="danger">{pwError}</Alert>}
            <Field label="Contraseña actual"><Input type="password" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} /></Field>
            <Field label="Nueva contraseña"><Input type="password" autoComplete="new-password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} /></Field>
            <Field label="Confirmar nueva contraseña"><Input type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} /></Field>
            <div className="flex justify-end"><Button type="submit" loading={change.isPending}>Cambiar contraseña</Button></div>
          </form>
        </Card>
      </div>
    </>
  );
}
