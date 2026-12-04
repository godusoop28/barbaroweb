"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { LayoutGrid, Plus, Rows3 } from "lucide-react";
import { api } from "@/lib/api";
import { money } from "@/lib/format";
import type { Page, ProductListItem } from "@/types/api";
import { PageHeader } from "@/components/layout/app-shell";
import { DataTable, FilterBar, Pagination, SearchInput, type SortState } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { EmptyState, ErrorState, LoadingSkeleton, StatusBadge } from "@/components/ui/feedback";
import { Thumb } from "@/components/catalog/media";
import { useAllMaterials, useAllSuppliers, useCategories } from "@/hooks/use-catalog";
import { useSession } from "@/providers/session";
import { cn } from "@/lib/utils";
import { configStatus, costMethod as costMethodLabel, priceMethod as priceMethodLabel } from "@/lib/labels";

export default function ProductsPage() {
  return <React.Suspense fallback={<LoadingSkeleton />}><Products /></React.Suspense>;
}

function Products() {
  const router = useRouter();
  const params = useSearchParams();
  const { can } = useSession();
  const [q, setQ] = React.useState(params.get("q") ?? "");
  const [categoryId, setCategoryId] = React.useState("");
  const [materialId, setMaterialId] = React.useState("");
  const [supplierId, setSupplierId] = React.useState("");
  const [active, setActive] = React.useState("true");
  const [costMethod, setCostMethod] = React.useState("");
  const [status, setStatus] = React.useState("");
  const [page, setPage] = React.useState(0);
  const [sort, setSort] = React.useState<SortState>({ field: "baseCode", dir: "asc" });
  const [view, setView] = React.useState<"table" | "cards">("table");
  React.useEffect(() => setQ(params.get("q") ?? ""), [params]);
  React.useEffect(() => setPage(0), [q, categoryId, materialId, supplierId, active, costMethod, status]);

  const categories = useCategories();
  const materials = useAllMaterials(can("MATERIALS_MANAGE", "PRODUCTS_VIEW"));
  const suppliers = useAllSuppliers(can("SUPPLIERS_MANAGE", "PRODUCTS_VIEW"));
  const canCosts = can("COSTS_VIEW");
  const query = useQuery({
    queryKey: ["products", { q, categoryId, materialId, supplierId, active, costMethod, status, page, sort }],
    queryFn: () => api<Page<ProductListItem>>("/products", { query: { q, categoryId, materialId, supplierId, active, costMethod, status, page, size: view === "cards" ? 24 : 20, sort: sort ? `${sort.field},${sort.dir}` : undefined } }),
    placeholderData: (prev) => prev,
  });

  const columns: ColumnDef<ProductListItem, unknown>[] = [
    { id: "img", header: "", cell: ({ row }) => <Thumb url={row.original.mainImage?.url} alt={row.original.baseCode} className="h-11 w-14" />, meta: { className: "w-20" } },
    { accessorKey: "baseCode", header: "Código", meta: { sortField: "baseCode" }, cell: ({ getValue }) => <span className="num font-medium">{getValue<string>()}</span> },
    { accessorKey: "categoryName", header: "Categoría", cell: ({ getValue }) => <span className="text-stone">{getValue<string>()}</span> },
    { id: "dims", header: "Medidas", cell: ({ row }) => <span className="text-xs text-stone">{row.original.dimensionsText ?? "—"}</span> },
    { id: "mats", header: "Materiales", cell: ({ row }) => row.original.materialsCount || "—" },
    ...(canCosts ? [
      { id: "method", header: "Costo · precio", cell: ({ row }: { row: { original: ProductListItem } }) => (
        <span className="text-xs text-stone">{costMethodLabel[row.original.costMethod]?.short} · {priceMethodLabel[row.original.priceMethod]?.short}
          {row.original.costItemsCount > 0 && <span className="block">{row.original.costItemsCount} presupuesto(s)</span>}</span>) },
      { id: "cost", header: "Costo total", cell: ({ row }: { row: { original: ProductListItem } }) => row.original.costKnown && row.original.totalCost != null
        ? <span className="num">{money(row.original.totalCost)}</span> : <span className="text-xs text-warning">Pendiente</span> },
    ] as ColumnDef<ProductListItem, unknown>[] : []),
    { id: "price", header: "Precio (sin IVA)", cell: ({ row }) => row.original.priceReady && row.original.unitPrice != null ? <span className="num">{money(row.original.unitPrice)}</span> : <span className="text-xs text-warning">PENDIENTE DE CONFIGURACIÓN</span> },
    ...(canCosts ? [{ id: "config", header: "Configuración", cell: ({ row }: { row: { original: ProductListItem } }) => <StatusBadge {...configStatus[row.original.configStatus]} /> }] as ColumnDef<ProductListItem, unknown>[] : []),
    { id: "status", header: "Estado", cell: ({ row }) => <StatusBadge label={row.original.active ? "Activo" : "Inactivo"} tone={row.original.active ? "success" : "neutral"} /> },
  ];

  return (
    <>
      <PageHeader title="Productos" description="Muebles del catálogo identificados por código, con sus materiales y medidas."
        actions={can("PRODUCTS_CREATE") && <Link href="/productos/nuevo"><Button><Plus className="h-4 w-4" />Nuevo producto</Button></Link>} />
      <div className="card">
        <FilterBar>
          <SearchInput value={q} onChange={setQ} placeholder="Código del producto" className="sm:w-80" />
          <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="sm:w-48" aria-label="Categoría">
            <option value="">Todas las categorías</option>
            {categories.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
          <Select value={materialId} onChange={(e) => setMaterialId(e.target.value)} className="sm:w-44" aria-label="Material">
            <option value="">Cualquier material</option>
            {materials.data?.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </Select>
          <Select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="sm:w-44" aria-label="Proveedor">
            <option value="">Cualquier proveedor</option>
            {suppliers.data?.map((s) => <option key={s.id} value={s.id}>{s.tradeName}</option>)}
          </Select>
          {canCosts && (
            <>
              <Select value={costMethod} onChange={(e) => setCostMethod(e.target.value)} className="sm:w-44" aria-label="Método de costo">
                <option value="">Cualquier método de costo</option>
                {Object.entries(costMethodLabel).map(([k, m]) => <option key={k} value={k}>{m.label}</option>)}
              </Select>
              <Select value={status} onChange={(e) => setStatus(e.target.value)} className="sm:w-40" aria-label="Configuración">
                <option value="">Cualquier configuración</option>
                {Object.entries(configStatus).map(([k, m]) => <option key={k} value={k}>{m.label}</option>)}
              </Select>
            </>
          )}
          <Select value={active} onChange={(e) => setActive(e.target.value)} className="sm:w-36" aria-label="Estado">
            <option value="true">Activos</option><option value="false">Inactivos</option><option value="">Todos</option>
          </Select>
          <div className="ml-auto flex rounded-lg border border-line bg-white p-0.5" role="group" aria-label="Vista">
            <button className={cn("rounded-md p-1.5", view === "table" ? "bg-sand/50 text-coffee" : "text-stone")} onClick={() => setView("table")} aria-pressed={view === "table"} aria-label="Vista de tabla"><Rows3 className="h-4 w-4" /></button>
            <button className={cn("rounded-md p-1.5", view === "cards" ? "bg-sand/50 text-coffee" : "text-stone")} onClick={() => setView("cards")} aria-pressed={view === "cards"} aria-label="Vista de tarjetas"><LayoutGrid className="h-4 w-4" /></button>
          </div>
        </FilterBar>
        {view === "table" ? (
          <DataTable columns={columns} data={query.data?.content} loading={query.isFetching} error={query.error ? (query.error as Error).message : null} onRetry={() => query.refetch()}
            page={page} totalPages={query.data?.totalPages} totalElements={query.data?.totalElements} onPageChange={setPage} sort={sort} onSortChange={setSort}
            onRowClick={(p) => router.push(`/productos/${p.id}`)} rowKey={(p) => p.id}
            empty={<EmptyState title="No hay productos" description="Ajusta los filtros o registra un nuevo modelo." />} />
        ) : query.error ? <ErrorState message={(query.error as Error).message} onRetry={() => query.refetch()} /> : !query.data ? <LoadingSkeleton /> : (
          <>
            {query.data.content.length === 0 ? <EmptyState title="No hay productos" /> : (
              <div className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {query.data.content.map((p) => (
                  <Link key={p.id} href={`/productos/${p.id}`} className="group overflow-hidden rounded-xl border border-line bg-white transition hover:border-sand hover:shadow-sm">
                    <Thumb url={p.mainImage?.url} alt={p.baseCode} className="aspect-[4/3] w-full transition group-hover:opacity-95" rounded="rounded-none" />
                    <div className="p-4">
                      <p className="text-xs text-stone">{p.categoryName}</p>
                      <p className="num mt-0.5 font-serif text-lg text-coffee">{p.baseCode}</p>
                      <div className="mt-2 flex items-center justify-between">
                        <span className="text-xs text-stone">{p.priceReady && p.unitPrice != null ? money(p.unitPrice) : "PENDIENTE DE CONFIGURACIÓN"}</span>
                        {!p.active && <StatusBadge label="Inactivo" />}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
            {query.data.totalPages > 1 && <Pagination page={page} totalPages={query.data.totalPages} totalElements={query.data.totalElements} onPageChange={setPage} />}
          </>
        )}
      </div>
    </>
  );
}
