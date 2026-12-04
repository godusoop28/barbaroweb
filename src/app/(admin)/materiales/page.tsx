"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { money } from "@/lib/format";
import { priceStatus, unitName } from "@/lib/labels";
import type { Material, MaterialType, Page } from "@/types/api";
import { PageHeader } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Checkbox, CurrencyInput, Field, Input, Select } from "@/components/ui/field";
import { Alert, Card, StatusBadge } from "@/components/ui/feedback";
import { Drawer } from "@/components/ui/overlay";
import { DataTable, FilterBar, SearchInput, type SortState } from "@/components/ui/data-table";
import { Tabs } from "@/components/ui/tabs";
import { FileUploader, Thumb } from "@/components/catalog/media";
import { BulkPricePanel, CatalogReviewPanel } from "@/components/catalog/bulk-price";
import { useActiveUnits, useAllSuppliers, useMaterialTypes } from "@/hooks/use-catalog";
import { useSession } from "@/providers/session";

function MaterialForm({ material, types, onDone }: { material?: Material; types: MaterialType[]; onDone: () => void }) {
  const qc = useQueryClient();
  const { can } = useSession();
  const units = useActiveUnits();
  const suppliers = useAllSuppliers();
  const canPrice = can("PRICING_MANAGE");
  const [v, setV] = React.useState({
    name: material?.name ?? "", materialTypeId: material ? String(material.materialTypeId) : "", unitCode: material?.unitCode ?? "",
    unitPrice: material?.unitPrice != null ? String(material.unitPrice) : "", pending: material ? material.unitPrice == null : true,
    supplierId: material?.supplierId ? String(material.supplierId) : "", active: material?.active ?? true,
    imageFileId: material?.image?.id ?? (null as number | null), imageUrl: material?.image?.url,
  });
  const [error, setError] = React.useState<string | null>(null);
  const type = types.find((t) => String(t.id) === v.materialTypeId);
  const save = useMutation({
    mutationFn: () => {
      const price = canPrice ? (v.pending || v.unitPrice === "" ? null : Number(v.unitPrice)) : material?.unitPrice ?? null;
      const body = { name: v.name, materialTypeId: Number(v.materialTypeId) || null, unitCode: v.unitCode || type?.defaultUnit || null, unitPrice: price,
        supplierId: v.supplierId ? Number(v.supplierId) : null, imageFileId: v.imageFileId, active: v.active, version: material?.version };
      return material ? api(`/materials/${material.id}`, { method: "PATCH", body }) : api("/materials", { method: "POST", body });
    },
    meta: { silent: true },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["materials"] }); qc.invalidateQueries({ queryKey: ["material-types"] }); toast.success("Material guardado"); onDone(); },
    onError: (e: ApiError) => setError(e.message),
  });
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setError(null); save.mutate(); }}>
      {error && <Alert tone="danger">{error}</Alert>}
      {material && canPrice && <Alert tone="info">Al cambiar el precio, las cotizaciones nuevas lo usan automáticamente. Las cotizaciones emitidas conservan sus valores.</Alert>}
      {material && material.productsCount > 0 && <p className="text-xs text-stone">Usado en {material.productsCount} producto(s). La unidad no puede cambiarse mientras esté en uso.</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre" required className="sm:col-span-2"><Input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /></Field>
        <Field label="Tipo de material" required>
          <Select value={v.materialTypeId} onChange={(e) => setV({ ...v, materialTypeId: e.target.value, unitCode: v.unitCode || (types.find((t) => String(t.id) === e.target.value)?.defaultUnit ?? "") })}>
            <option value="">Selecciona…</option>{types.filter((t) => t.active).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </Select>
        </Field>
        <Field label="Unidad de medida" required>
          <Select value={v.unitCode} onChange={(e) => setV({ ...v, unitCode: e.target.value })} disabled={!!material && material.productsCount > 0}>
            <option value="">Selecciona…</option>{units.data?.map((u) => <option key={u.code} value={u.code}>{u.name} ({u.code})</option>)}
          </Select>
        </Field>
        {types.find((t) => String(t.id) === v.materialTypeId)?.costBasis === "PER_PRODUCT" && (
          <div className="sm:col-span-2"><Alert tone="info" title="Precio por mueble">
            Este tipo de material no se cotiza por unidad: el carpintero da un precio distinto para cada mueble. Captúralo en la ficha de cada
            producto (Editar → Materiales). El precio por unidad es opcional y no se usa en esos productos.
          </Alert></div>
        )}
        {canPrice ? (
          <div className="space-y-2 sm:col-span-2">
            <Checkbox label="Precio pendiente" description="Marca esta opción si aún no se tiene el precio. Nunca se cotiza como $0." checked={v.pending} onChange={(e) => setV({ ...v, pending: e.target.checked })} />
            {!v.pending && <Field label={`Precio por ${(unitName[v.unitCode] ?? "unidad").toLowerCase()} (MXN, sin IVA)`} required><CurrencyInput value={v.unitPrice} onChange={(e) => setV({ ...v, unitPrice: e.target.value })} /></Field>}
          </div>
        ) : material?.unitPrice !== undefined ? (
          <Field label="Precio por unidad" hint="Sólo lectura"><Input value={material.unitPrice != null ? money(material.unitPrice) : "Pendiente"} disabled /></Field>
        ) : null}
        <Field label="Proveedor"><Select value={v.supplierId} onChange={(e) => setV({ ...v, supplierId: e.target.value })}><option value="">Ninguno</option>{suppliers.data?.map((s) => <option key={s.id} value={s.id}>{s.tradeName}</option>)}</Select></Field>
        <Field label="Estado"><Checkbox label="Activo" checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} /></Field>
        <Field label="Fotografía o muestra" className="sm:col-span-2">
          {v.imageUrl ? <div className="flex items-center gap-3"><Thumb url={v.imageUrl} alt={v.name} className="h-16 w-16" /><Button variant="ghost" size="sm" onClick={() => setV({ ...v, imageFileId: null, imageUrl: undefined })}>Quitar</Button></div>
            : <FileUploader purpose="MATERIAL_IMAGE" label="Subir fotografía" onUploaded={(f) => setV({ ...v, imageFileId: f.id, imageUrl: f.url })} />}
        </Field>
      </div>
      <div className="flex justify-end gap-2"><Button variant="outline" onClick={onDone}>Cancelar</Button><Button type="submit" loading={save.isPending}>Guardar</Button></div>
    </form>
  );
}

function TypesPanel({ types }: { types: MaterialType[] }) {
  return (
    <Card title="Tipos de material" description="Catálogo fijo de tipos. La unidad predeterminada se propone al registrar un material. Madera y carpintería se costean con el precio del carpintero por mueble.">
      <ul className="divide-y divide-line">
        {types.map((t) => (
          <li key={t.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
            <div className="min-w-0 flex-1"><p className="font-medium">{t.name}</p><p className="text-xs text-stone">{t.materialCount} materiales · {t.costBasis === "PER_PRODUCT" ? "precio por mueble (lo da el carpintero)" : `unidad ${t.defaultUnit ? unitName[t.defaultUnit] ?? t.defaultUnit : "—"}`}</p></div>
            {!t.active && <StatusBadge label="Inactivo" />}
          </li>
        ))}
      </ul>
    </Card>
  );
}

export default function MaterialsPage() {
  const { can } = useSession();
  const types = useMaterialTypes();
  const [q, setQ] = React.useState("");
  const [typeId, setTypeId] = React.useState("");
  const [active, setActive] = React.useState("true");
  const [pending, setPending] = React.useState("");
  const [page, setPage] = React.useState(0);
  const [sort, setSort] = React.useState<SortState>({ field: "name", dir: "asc" });
  const [edit, setEdit] = React.useState<{ open: boolean; m?: Material }>({ open: false });
  React.useEffect(() => setPage(0), [q, typeId, active, pending]);
  const query = useQuery({ queryKey: ["materials", { q, typeId, active, pending, page, sort }], placeholderData: (p) => p,
    queryFn: () => api<Page<Material>>("/materials", { query: { q, typeId, active, pending, page, sort: sort ? `${sort.field},${sort.dir}` : undefined } }) });
  const showPrices = can("COSTS_VIEW", "PRICING_MANAGE");
  const columns: ColumnDef<Material, unknown>[] = [
    { id: "img", header: "", cell: ({ row }) => <Thumb url={row.original.image?.url} alt={row.original.name} className="h-9 w-9" />, meta: { className: "w-14" } },
    { accessorKey: "name", header: "Material", meta: { sortField: "name" }, cell: ({ getValue }) => <span className="font-medium">{getValue<string>()}</span> },
    { id: "type", header: "Tipo", cell: ({ row }) => <span className="text-stone">{row.original.materialTypeName}</span> },
    { id: "unit", header: "Unidad", cell: ({ row }) => <span className="text-xs">{unitName[row.original.unitCode] ?? row.original.unitCode}</span> },
    ...(showPrices ? [{ id: "price", header: "Precio", meta: { align: "right" }, cell: ({ row }) => row.original.unitPrice != null ? <span className="num">{money(row.original.unitPrice)}{row.original.ruleSummary && <span className="block text-xs text-stone">{row.original.ruleSummary}</span>}</span> : <span className="text-xs text-stone">—</span> } as ColumnDef<Material, unknown>] : []),
    { id: "ps", header: "Precio", cell: ({ row }) => <StatusBadge {...priceStatus[row.original.priceStatus]} /> },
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
              <SearchInput value={q} onChange={setQ} placeholder="Nombre del material" className="sm:w-72" />
              <Select value={typeId} onChange={(e) => setTypeId(e.target.value)} className="sm:w-48" aria-label="Tipo"><option value="">Todos los tipos</option>{types.data?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select>
              <Select value={pending} onChange={(e) => setPending(e.target.value)} className="sm:w-48" aria-label="Precio"><option value="">Cualquier precio</option><option value="true">Precio pendiente</option><option value="false">Con precio</option></Select>
              <Select value={active} onChange={(e) => setActive(e.target.value)} className="sm:w-36" aria-label="Estado"><option value="true">Activos</option><option value="false">Inactivos</option><option value="">Todos</option></Select>
            </FilterBar>
            <DataTable columns={columns} data={query.data?.content} loading={query.isFetching} error={query.error ? (query.error as Error).message : null} onRetry={() => query.refetch()}
              page={page} totalPages={query.data?.totalPages} totalElements={query.data?.totalElements} onPageChange={setPage} sort={sort} onSortChange={setSort}
              onRowClick={(m) => setEdit({ open: true, m })} rowKey={(m) => m.id} />
          </div>
        ) },
        { value: "tipos", label: "Tipos de material", content: types.data ? <TypesPanel types={types.data} /> : null },
        { value: "precio-masivo", label: "Precio por tipo", hidden: !(can("PRICING_MANAGE") && can("SETTINGS_MANAGE")), content: types.data ? <BulkPricePanel types={types.data} /> : null },
        { value: "revision", label: "Revisión del catálogo", hidden: !can("MATERIALS_MANAGE"), content: <CatalogReviewPanel /> },
      ]} />
      <Drawer open={edit.open} onOpenChange={(o) => !o && setEdit({ open: false })} title={edit.m ? `Editar ${edit.m.name}` : "Agregar material"}>
        {edit.open && types.data && <MaterialForm material={edit.m} types={types.data} onDone={() => setEdit({ open: false })} />}
      </Drawer>
    </>
  );
}
