"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import type { Permission, Role } from "@/types/api";
import { PageHeader } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Alert, Card, LoadingSkeleton, StatusBadge } from "@/components/ui/feedback";
import { cn } from "@/lib/utils";

export default function RolesPage() {
  const qc = useQueryClient();
  const roles = useQuery({ queryKey: ["roles"], queryFn: () => api<Role[]>("/roles") });
  const perms = useQuery({ queryKey: ["permissions"], queryFn: () => api<Permission[]>("/permissions") });
  const [selected, setSelected] = React.useState<number | "new" | null>(null);
  const [v, setV] = React.useState({ name: "", description: "", permissions: new Set<string>() });
  const [error, setError] = React.useState<string | null>(null);
  const role = roles.data?.find((r) => r.id === selected);
  React.useEffect(() => {
    if (selected === null && roles.data?.length) setSelected(roles.data[0].id);
  }, [roles.data, selected]);
  React.useEffect(() => {
    if (selected === "new") setV({ name: "", description: "", permissions: new Set() });
    else if (role) setV({ name: role.name, description: role.description ?? "", permissions: new Set(role.permissions) });
    setError(null);
  }, [selected, role]);
  const save = useMutation({
    mutationFn: () => {
      const body = { name: v.name, description: v.description || null, permissions: [...v.permissions], version: role?.version };
      return selected === "new" ? api<Role>("/roles", { method: "POST", body }) : api<Role>(`/roles/${selected}`, { method: "PATCH", body });
    },
    meta: { silent: true },
    onSuccess: (r) => { qc.invalidateQueries({ queryKey: ["roles"] }); qc.invalidateQueries({ queryKey: ["me"] }); setSelected(r.id); toast.success("Rol guardado", { description: "Los usuarios con este rol deberán iniciar sesión de nuevo si perdieron permisos." }); },
    onError: (e: ApiError) => setError(e.message),
  });
  const modules = React.useMemo(() => {
    const m = new Map<string, Permission[]>();
    perms.data?.forEach((p) => m.set(p.module, [...(m.get(p.module) ?? []), p]));
    return [...m.entries()];
  }, [perms.data]);
  return (
    <>
      <PageHeader title="Roles y permisos" description="Los roles son ejemplos configurables. La API verifica cada permiso en cada operación."
        actions={<Button onClick={() => setSelected("new")}><Plus className="h-4 w-4" />Nuevo rol</Button>} />
      {!roles.data || !perms.data ? <LoadingSkeleton /> : (
        <div className="grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
          <Card className="h-fit">
            <ul className="p-2">{roles.data.map((r) => (
              <li key={r.id}><button className={cn("flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm", selected === r.id ? "bg-coffee text-warm" : "hover:bg-sand/40")} onClick={() => setSelected(r.id)}>
                <span>{r.name}</span><span className={cn("text-xs", selected === r.id ? "text-sand" : "text-stone")}>{r.userCount} usuarios</span>
              </button></li>
            ))}</ul>
          </Card>
          <Card title={selected === "new" ? "Nuevo rol" : role?.name} description={role?.systemRole ? "Rol base del sistema" : undefined}
            actions={<Button loading={save.isPending} onClick={() => { setError(null); save.mutate(); }}>Guardar</Button>}>
            <div className="space-y-5 p-5">
              {error && <Alert tone="danger">{error}</Alert>}
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Nombre" required><Input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /></Field>
                <Field label="Descripción"><Input value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} /></Field>
              </div>
              {v.permissions.has("COSTS_VIEW") || <Alert tone="info">Sin «Consultar costos internos», este rol no recibirá costos ni utilidades desde la API.</Alert>}
              {modules.map(([module, list]) => (
                <fieldset key={module}>
                  <legend className="eyebrow mb-2">{module}</legend>
                  <div className="grid gap-2 sm:grid-cols-2">{list.map((p) => (
                    <label key={p.code} className="flex items-center gap-2.5 rounded-lg border border-line bg-white px-3 py-2 text-sm has-[:checked]:border-taupe">
                      <input type="checkbox" className="accent-[#402622]" checked={v.permissions.has(p.code)} onChange={(e) => { const s = new Set(v.permissions); if (e.target.checked) s.add(p.code); else s.delete(p.code); setV({ ...v, permissions: s }); }} />
                      {p.name}
                    </label>
                  ))}</div>
                </fieldset>
              ))}
              <p className="text-xs text-stone">{v.permissions.size} permisos seleccionados. {role && <StatusBadge label={`${role.userCount} usuarios`} />}</p>
            </div>
          </Card>
        </div>
      )}
    </>
  );
}
