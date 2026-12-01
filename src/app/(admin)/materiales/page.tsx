"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { money } from "@/lib/format";
import type { Material, MaterialType, Page } from "@/types/api";
import { PageHeader } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { CurrencyInput, Field, Input, Select, Textarea } from "@/components/ui/field";
import { Alert, Card, StatusBadge } from "@/components/ui/feedback";
import { Drawer, Modal } from "@/components/ui/overlay";
import { DataTable, FilterBar, SearchInput, type SortState } from "@/components/ui/data-table";
import { Tabs } from "@/components/ui/tabs";
import { FileUploader, Thumb } from "@/components/catalog/media";
import { useAllSuppliers, useMaterialTypes, useUnits } from "@/hooks/use-catalog";
import { useSession } from "@/providers/session";

function MaterialForm({ material, types, onDone }: { material?: Material; types: MaterialType[]; onDone: () => void }) {
  const qc = useQueryClient();
  const { can } = useSession();
  const units = useUnits();
  const suppliers = useAllSuppliers();
  const canPrice = can("PRICING_MANAGE");
  const [v, setV] = React.useState({
    code: material?.code ?? "", name: material?.name ?? "", materialTypeId: material ? String(material.materialTypeId) : "", gradeId: material?.gradeId ? String(material.gradeId) : "",
    description: material?.description ?? "", colorHex: material?.colorHex ?? "", unitCode: material?.unitCode ?? "", unitPrice: material?.unitPrice != null ? String(material.unitPrice) : "",
    supplierId: material?.supplierId ? String(material.supplierId) : "", notes: material?.notes ?? "", imageFileId: material?.image?.id ?? null as number | null, imageUrl: material?.image?.url,
  });
  const [error, setError] = React.useState<string | null>(null);
  const type = types.find((t) => String(t.id) === v.materialTypeId);
  const status = useMutation({
    mutationFn: () => api(`/materials/${material!.id}/status`, { method: "PATCH", body: { active: !material!.active } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["materials"] }); toast.success("Estado actualizado"); onDone(); },
  });
  const save = useMutation({
    mutationFn: () => {
      const body = { code: v.code, name: v.name, materialTypeId: Number(v.materialTypeId), gradeId: v.gradeId ? Number(v.gradeId) : null, description: v.description || null,
        imageFileId: v.imageFileId, colorHex: v.colorHex || null, unitCode: v.unitCode || type?.defaultUnit, unitPrice: canPrice && v.unitPrice !== "" ? Number(v.unitPrice) : material?.unitPrice ?? null,
        supplierId: v.supplierId ? Number(v.supplierId) : null, notes: v.notes || null, version: material?.version };
      return material ? api(`/materials/${material.id}`, { method: "PATCH", body }) : api("/materials", { method: "POST", body });
    },
    meta: { silent: true },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["materials"] }); qc.invalidateQueries({ queryKey: ["pricing"] }); toast.success("Material guardado"); onDone(); },
    onError: (e: ApiError) => setError(e.message),
  });
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setError(null); save.mutate(); }}>
      {error && <Alert tone="danger">{error}</Alert>}
      {material && canPrice && <Alert tone="info">Al cambiar el precio, las nuevas cotizaciones lo usarán automáticamente. Las cotizaciones emitidas conservan sus valores.</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Código" required><Input value={v.code} className="num uppercase" onChange={(e) => setV({ ...v, code: e.target.value.toUpperCase() })} /></Field>
        <Field label="Nombre" required><Input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /></Field>
        <Field label="Tipo de material" required><Select value={v.materialTypeId} onChange={(e) => setV({ ...v, materialTypeId: e.target.value, gradeId: "", unitCode: types.find((t) => String(t.id) === e.target.value)?.defaultUnit ?? v.unitCode })}>
          <option value="">Selecciona…</option>{types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></Field>
        <Field label="Rango comercial" hint="Ej. Estándar, Premium"><Select value={v.gradeId} onChange={(e) => setV({ ...v, gradeId: e.target.value })} disabled={!type?.grades.length}>
          <option value="">Sin rango</option>{type?.grades.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</Select></Field>
        <Field label="Unidad" required><Select value={v.unitCode} onChange={(e) => setV({ ...v, unitCode: e.target.value })}><option value="">Selecciona…</option>{units.data?.map((u) => <option key={u.code} value={u.code}>{u.name}</option>)}</Select></Field>
        {(material?.unitPrice !== undefined || canPrice) && <Field label="Precio por unidad (MXN)" hint={canPrice ? undefined : "Sólo lectura"}><CurrencyInput value={v.unitPrice} disabled={!canPrice} onChange={(e) => setV({ ...v, unitPrice: e.target.value })} /></Field>}
        <Field label="Proveedor principal"><Select value={v.supplierId} onChange={(e) => setV({ ...v, supplierId: e.target.value })}><option value="">Ninguno</option>{suppliers.data?.map((s) => <option key={s.id} value={s.id}>{s.tradeName}</option>)}</Select></Field>
        <Field label="Color de muestra" hint="Opcional"><div className="flex gap-2"><input type="color" value={v.colorHex || "#d9cdbe"} onChange={(e) => setV({ ...v, colorHex: e.target.value.toUpperCase() })} className="h-10 w-12 rounded border border-line" aria-label="Color" /><Input value={v.colorHex} onChange={(e) => setV({ ...v, colorHex: e.target.value })} placeholder="#RRGGBB" /></div></Field>
        <Field label="Descripción" className="sm:col-span-2"><Textarea rows={2} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} /></Field>
        <Field label="Observaciones" className="sm:col-span-2"><Textarea rows={2} value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} /></Field>
        <Field label="Imagen o muestra" className="sm:col-span-2">
          {v.imageUrl ? <div className="flex items-center gap-3"><Thumb url={v.imageUrl} alt={v.name} className="h-16 w-16" /><Button variant="ghost" size="sm" onClick={() => setV({ ...v, imageFileId: null, imageUrl: undefined })}>Quitar</Button></div>
            : <FileUploader purpose="MATERIAL_IMAGE" label="Subir muestra" onUploaded={(f) => setV({ ...v, imageFileId: f.id, imageUrl: f.url })} />}
        </Field>
      </div>
      <div className="flex justify-between gap-2">
        {material ? <Button variant="ghost" onClick={() => status.mutate()} loading={status.isPending}>{material.active ? "Desactivar material" : "Reactivar material"}</Button> : <span />}
        <div className="flex gap-2"><Button variant="outline" onClick={onDone}>Cancelar</Button><Button type="submit" loading={save.isPending}>Guardar</Button></div>
      </div>
    </form>
  );
}

function TypesPanel({ types }: { types: MaterialType[] }) {
  const qc = useQueryClient();
  const [typeForm, setTypeForm] = React.useState<{ open: boolean; t?: MaterialType }>({ open: false });
  const [gradeFor, setGradeFor] = React.useState<MaterialType | null>(null);
  const [tv, setTv] = React.useState({ name: "", code: "", defaultUnit: "" });
  const [gv, setGv] = React.useState({ name: "", code: "" });
  const units = useUnits();
  const saveType = useMutation({
    mutationFn: () => typeForm.t ? api(`/material-types/${typeForm.t.id}`, { method: "PATCH", body: { ...tv, version: typeForm.t.version } }) : api("/material-types", { method: "POST", body: tv }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["material-types"] }); setTypeForm({ open: false }); toast.success("Tipo guardado"); },
  });
  const saveGrade = useMutation({
    mutationFn: () => api(`/material-types/${gradeFor!.id}/grades`, { method: "POST", body: gv }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["material-types"] }); setGradeFor(null); toast.success("Rango agregado"); },
  });
  return (
    <Card title="Tipos de material y rangos comerciales" description="Ej. Tela → Estándar, Premium, Piel. Varios materiales pueden compartir un rango sin duplicar reglas."
      actions={<Button size="sm" onClick={() => { setTv({ name: "", code: "", defaultUnit: "" }); setTypeForm({ open: true }); }}><Plus className="h-4 w-4" />Nuevo tipo</Button>}>
      <ul className="divide-y divide-line">
        {types.map((t) => (
          <li key={t.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
            <div className="min-w-0 flex-1"><p className="font-medium">{t.name} <span className="num text-xs text-stone">({t.code})</span></p><p className="text-xs text-stone">{t.materialCount} materiales · unidad {t.defaultUnit ?? "—"}</p></div>
            <div className="flex flex-wrap gap-1.5">{t.grades.map((g) => <StatusBadge key={g.id} label={g.name} tone="accent" />)}</div>
            <Button size="sm" variant="ghost" onClick={() => { setGv({ name: "", code: "" }); setGradeFor(t); }}><Plus className="h-4 w-4" />Rango</Button>
            <Button size="sm" variant="ghost" onClick={() => { setTv({ name: t.name, code: t.code, defaultUnit: t.defaultUnit ?? "" }); setTypeForm({ open: true, t }); }}>Editar</Button>
          </li>
        ))}
      </ul>
      <Modal open={typeForm.open} onOpenChange={(o) => !o && setTypeForm({ open: false })} title={typeForm.t ? "Editar tipo" : "Nuevo tipo de material"}
        footer={<><Button variant="outline" onClick={() => setTypeForm({ open: false })}>Cancelar</Button><Button loading={saveType.isPending} onClick={() => saveType.mutate()}>Guardar</Button></>}>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Nombre" className="sm:col-span-2"><Input value={tv.name} onChange={(e) => setTv({ ...tv, name: e.target.value })} /></Field>
          <Field label="Código"><Input value={tv.code} className="uppercase" onChange={(e) => setTv({ ...tv, code: e.target.value.toUpperCase() })} /></Field>
          <Field label="Unidad predeterminada" className="sm:col-span-3"><Select value={tv.defaultUnit} onChange={(e) => setTv({ ...tv, defaultUnit: e.target.value })}><option value="">—</option>{units.data?.map((u) => <option key={u.code} value={u.code}>{u.name}</option>)}</Select></Field>
        </div>
      </Modal>
      <Modal open={!!gradeFor} onOpenChange={(o) => !o && setGradeFor(null)} title={`Nuevo rango para ${gradeFor?.name ?? ""}`}
        footer={<><Button variant="outline" onClick={() => setGradeFor(null)}>Cancelar</Button><Button loading={saveGrade.isPending} onClick={() => saveGrade.mutate()}>Guardar</Button></>}>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Nombre" className="sm:col-span-2"><Input value={gv.name} onChange={(e) => setGv({ ...gv, name: e.target.value })} placeholder="Premium" /></Field>
          <Field label="Código"><Input value={gv.code} className="uppercase" onChange={(e) => setGv({ ...gv, code: e.target.value.toUpperCase() })} placeholder="PRE" /></Field>
        </div>
      </Modal>
    </Card>
  );
}

export default function MaterialsPage() {
  const types = useMaterialTypes();
  const [q, setQ] = React.useState("");
  const [typeId, setTypeId] = React.useState("");
  const [active, setActive] = React.useState("true");
  const [page, setPage] = React.useState(0);
  const [sort, setSort] = React.useState<SortState>({ field: "name", dir: "asc" });
  const [edit, setEdit] = React.useState<{ open: boolean; m?: Material }>({ open: false });
  React.useEffect(() => setPage(0), [q, typeId, active]);
  const query = useQuery({ queryKey: ["materials", { q, typeId, active, page, sort }], placeholderData: (p) => p,
    queryFn: () => api<Page<Material>>("/materials", { query: { q, typeId, active, page, sort: sort ? `${sort.field},${sort.dir}` : undefined } }) });
  const columns: ColumnDef<Material, unknown>[] = [
    { id: "img", header: "", cell: ({ row }) => row.original.image ? <Thumb url={row.original.image.url} alt={row.original.name} className="h-9 w-9" /> : <span className="block h-9 w-9 rounded-lg border border-line" style={{ background: row.original.colorHex ?? "#F5F2ED" }} />, meta: { className: "w-14" } },
    { accessorKey: "code", header: "Código", meta: { sortField: "code" }, cell: ({ getValue }) => <span className="num">{getValue<string>()}</span> },
    { accessorKey: "name", header: "Material", meta: { sortField: "name" }, cell: ({ getValue }) => <span className="font-medium">{getValue<string>()}</span> },
    { id: "type", header: "Tipo / rango", cell: ({ row }) => <span className="text-stone">{row.original.materialTypeName}{row.original.gradeName && ` · ${row.original.gradeName}`}</span> },
    { accessorKey: "unitPrice", header: "Precio", meta: { sortField: "unitPrice", align: "right" }, cell: ({ row }) => row.original.unitPrice != null ? `${money(row.original.unitPrice)} / ${row.original.unitCode}` : row.original.unitCode },
    { accessorKey: "supplierName", header: "Proveedor", cell: ({ getValue }) => getValue<string>() ?? "—" },
    { id: "s", header: "Estado", cell: ({ row }) => <StatusBadge label={row.original.active ? "Activo" : "Inactivo"} tone={row.original.active ? "success" : "neutral"} /> },
  ];
  return (
    <>
      <PageHeader title="Materiales" description="Actualiza un material una sola vez y todas las cotizaciones nuevas usarán su valor vigente."
        actions={<Button onClick={() => setEdit({ open: true })}><Plus className="h-4 w-4" />Agregar material</Button>} />
      <Tabs tabs={[
        { value: "materiales", label: "Materiales", content: (
          <div className="card">
            <FilterBar>
              <SearchInput value={q} onChange={setQ} placeholder="Nombre o código" className="sm:w-72" />
              <Select value={typeId} onChange={(e) => setTypeId(e.target.value)} className="sm:w-48" aria-label="Tipo"><option value="">Todos los tipos</option>{types.data?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select>
              <Select value={active} onChange={(e) => setActive(e.target.value)} className="sm:w-36" aria-label="Estado"><option value="true">Activos</option><option value="false">Inactivos</option><option value="">Todos</option></Select>
            </FilterBar>
            <DataTable columns={columns} data={query.data?.content} loading={query.isFetching} error={query.error ? (query.error as Error).message : null} onRetry={() => query.refetch()}
              page={page} totalPages={query.data?.totalPages} totalElements={query.data?.totalElements} onPageChange={setPage} sort={sort} onSortChange={setSort}
              onRowClick={(m) => setEdit({ open: true, m })} rowKey={(m) => m.id} />
          </div>
        ) },
        { value: "tipos", label: "Tipos y rangos", content: types.data ? <TypesPanel types={types.data} /> : null },
      ]} />
      <Drawer open={edit.open} onOpenChange={(o) => !o && setEdit({ open: false })} title={edit.m ? `Editar ${edit.m.name}` : "Agregar material"}>
        {edit.open && types.data && <MaterialForm material={edit.m} types={types.data} onDone={() => setEdit({ open: false })} />}
      </Drawer>
    </>
  );
}
