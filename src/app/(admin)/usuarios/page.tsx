"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { dateTime } from "@/lib/format";
import type { Page, Role, User } from "@/types/api";
import { PageHeader } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select } from "@/components/ui/field";
import { Alert, StatusBadge } from "@/components/ui/feedback";
import { ConfirmDialog, Drawer } from "@/components/ui/overlay";
import { DataTable, FilterBar, SearchInput } from "@/components/ui/data-table";
import { useSession } from "@/providers/session";

function UserForm({ user, roles, onDone }: { user?: User; roles: Role[]; onDone: () => void }) {
  const qc = useQueryClient();
  const { can } = useSession();
  const [v, setV] = React.useState({ email: user?.email ?? "", fullName: user?.fullName ?? "", phone: user?.phone ?? "", password: "", roleIds: new Set(user?.roles.map((r) => r.id) ?? []), mustChangePassword: true });
  const [error, setError] = React.useState<string | null>(null);
  const save = useMutation({
    mutationFn: () => user
      ? api(`/users/${user.id}`, { method: "PATCH", body: { email: v.email, fullName: v.fullName, phone: v.phone, roleIds: can("ROLES_MANAGE") ? [...v.roleIds] : null, newPassword: v.password || null, version: user.version } })
      : api("/users", { method: "POST", body: { email: v.email, fullName: v.fullName, phone: v.phone || null, password: v.password, roleIds: [...v.roleIds], mustChangePassword: v.mustChangePassword } }),
    meta: { silent: true },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["users"] }); toast.success(user ? "Usuario actualizado" : "Usuario creado"); onDone(); },
    onError: (e: ApiError) => setError(e.message),
  });
  const unlock = useMutation({ mutationFn: () => api(`/users/${user!.id}`, { method: "PATCH", body: { unlock: true } }), onSuccess: () => { qc.invalidateQueries({ queryKey: ["users"] }); toast.success("Cuenta desbloqueada"); onDone(); } });
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setError(null); if (!v.roleIds.size) return setError("Asigna al menos un rol."); save.mutate(); }}>
      {error && <Alert tone="danger">{error}</Alert>}
      {user?.locked && <Alert tone="warning" title="Cuenta bloqueada temporalmente">Por intentos fallidos de acceso. <button type="button" className="underline" onClick={() => unlock.mutate()}>Desbloquear</button></Alert>}
      <Field label="Nombre completo" required><Input value={v.fullName} onChange={(e) => setV({ ...v, fullName: e.target.value })} /></Field>
      <Field label="Correo" required><Input type="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} /></Field>
      <Field label="Teléfono"><Input value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} /></Field>
      <Field label={user ? "Nueva contraseña temporal (opcional)" : "Contraseña temporal"} required={!user} hint="Mínimo 10 caracteres con letras y números. Comunícala de forma segura.">
        <Input type="password" autoComplete="new-password" value={v.password} onChange={(e) => setV({ ...v, password: e.target.value })} />
      </Field>
      {!user && <Checkbox label="Pedir cambio de contraseña al entrar" checked={v.mustChangePassword} onChange={(e) => setV({ ...v, mustChangePassword: e.target.checked })} />}
      <fieldset>
        <legend className="label">Roles</legend>
        {!can("ROLES_MANAGE") && user && <p className="mb-2 text-xs text-stone">Sólo quien administra roles puede cambiarlos.</p>}
        <div className="space-y-2">{roles.map((r) => (
          <Checkbox key={r.id} label={r.name} description={r.description} disabled={!!user && !can("ROLES_MANAGE")}
            checked={v.roleIds.has(r.id)} onChange={(e) => { const s = new Set(v.roleIds); if (e.target.checked) s.add(r.id); else s.delete(r.id); setV({ ...v, roleIds: s }); }} />
        ))}</div>
      </fieldset>
      <div className="flex justify-end gap-2"><Button variant="outline" onClick={onDone}>Cancelar</Button><Button type="submit" loading={save.isPending}>Guardar</Button></div>
    </form>
  );
}

export default function UsersPage() {
  const qc = useQueryClient();
  const { can, me } = useSession();
  const [q, setQ] = React.useState("");
  const [active, setActive] = React.useState("");
  const [page, setPage] = React.useState(0);
  const [edit, setEdit] = React.useState<{ open: boolean; u?: User }>({ open: false });
  const [toggle, setToggle] = React.useState<User | null>(null);
  const roles = useQuery({ queryKey: ["roles"], queryFn: () => api<Role[]>("/roles") });
  const query = useQuery({ queryKey: ["users", { q, active, page }], placeholderData: (p) => p, queryFn: () => api<Page<User>>("/users", { query: { q, active, page } }) });
  const status = useMutation({ mutationFn: (u: User) => api(`/users/${u.id}/status`, { method: "PATCH", body: { active: !u.active } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["users"] }); setToggle(null); toast.success("Estado actualizado"); } });
  const columns: ColumnDef<User, unknown>[] = [
    { accessorKey: "fullName", header: "Nombre", cell: ({ row }) => <span><span className="font-medium">{row.original.fullName}</span><span className="block text-xs text-stone">{row.original.email}</span></span> },
    { id: "roles", header: "Roles", cell: ({ row }) => row.original.roles.map((r) => r.name).join(", ") },
    { accessorKey: "lastLoginAt", header: "Último acceso", cell: ({ getValue }) => dateTime(getValue<string>()) },
    { id: "s", header: "Estado", cell: ({ row }) => <div className="flex gap-1.5"><StatusBadge label={row.original.active ? "Activo" : "Inactivo"} tone={row.original.active ? "success" : "neutral"} />{row.original.locked && <StatusBadge label="Bloqueado" tone="warning" />}</div> },
    { id: "a", header: "", cell: ({ row }) => can("USERS_DISABLE") && row.original.id !== me?.id && (
      <Button size="sm" variant="ghost" onClick={(e) => { e.stopPropagation(); setToggle(row.original); }}>{row.original.active ? "Desactivar" : "Reactivar"}</Button>) },
  ];
  return (
    <>
      <PageHeader title="Usuarios" description="Sólo los administradores autorizados crean usuarios. Desactivar un usuario cierra sus sesiones de inmediato."
        actions={can("USERS_CREATE") && <Button onClick={() => setEdit({ open: true })}><Plus className="h-4 w-4" />Nuevo usuario</Button>} />
      <div className="card">
        <FilterBar>
          <SearchInput value={q} onChange={setQ} placeholder="Nombre o correo" className="sm:w-72" />
          <Select value={active} onChange={(e) => setActive(e.target.value)} className="sm:w-36" aria-label="Estado"><option value="">Todos</option><option value="true">Activos</option><option value="false">Inactivos</option></Select>
        </FilterBar>
        <DataTable columns={columns} data={query.data?.content} loading={query.isFetching} error={query.error ? (query.error as Error).message : null} onRetry={() => query.refetch()}
          page={page} totalPages={query.data?.totalPages} totalElements={query.data?.totalElements} onPageChange={setPage}
          onRowClick={can("USERS_UPDATE") ? (u) => setEdit({ open: true, u }) : undefined} rowKey={(u) => u.id} />
      </div>
      <Drawer open={edit.open} onOpenChange={(o) => !o && setEdit({ open: false })} title={edit.u ? "Editar usuario" : "Nuevo usuario"}>
        {edit.open && roles.data && <UserForm user={edit.u} roles={roles.data} onDone={() => setEdit({ open: false })} />}
      </Drawer>
      <ConfirmDialog open={!!toggle} onOpenChange={(o) => !o && setToggle(null)} title={toggle?.active ? "Desactivar usuario" : "Reactivar usuario"} danger={toggle?.active}
        description={toggle?.active ? `${toggle.fullName} perderá el acceso de inmediato. No se permite desactivar al último administrador.` : ""} loading={status.isPending}
        onConfirm={() => toggle && status.mutate(toggle)} confirmLabel={toggle?.active ? "Desactivar" : "Reactivar"} />
    </>
  );
}
