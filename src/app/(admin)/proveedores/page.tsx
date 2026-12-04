"use client";

import { serviceType } from "@/lib/labels";
import * as React from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { api } from "@/lib/api";
import type { Page, Supplier } from "@/types/api";
import { PageHeader } from "@/components/layout/app-shell";
import { DataTable, FilterBar, SearchInput, type SortState } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { EmptyState, StatusBadge } from "@/components/ui/feedback";
import { Modal } from "@/components/ui/overlay";
import { SupplierForm } from "@/components/commercial/supplier-form";
import { useSession } from "@/providers/session";

export default function SuppliersPage() {
  const router = useRouter();
  const { can } = useSession();
  const [q, setQ] = React.useState("");
  const [active, setActive] = React.useState("true");
  const [page, setPage] = React.useState(0);
  const [sort, setSort] = React.useState<SortState>({ field: "tradeName", dir: "asc" });
  const [creating, setCreating] = React.useState(false);
  React.useEffect(() => setPage(0), [q, active]);
  const query = useQuery({ queryKey: ["suppliers", { q, active, page, sort }], placeholderData: (p) => p,
    queryFn: () => api<Page<Supplier>>("/suppliers", { query: { q, active, page, sort: sort ? `${sort.field},${sort.dir}` : undefined } }) });
  const columns: ColumnDef<Supplier, unknown>[] = [
    { accessorKey: "tradeName", header: "Proveedor", meta: { sortField: "tradeName" }, cell: ({ getValue }) => <span className="font-medium">{getValue<string>()}</span> },
    { accessorKey: "specialties", header: "Especialidades", cell: ({ row }) => <span className="text-stone">{row.original.serviceType && <b className="font-medium text-charcoal">{serviceType[row.original.serviceType]} · </b>}{row.original.specialties ?? "—"}</span> },
    { accessorKey: "contactName", header: "Contacto", cell: ({ row }) => [row.original.contactName, row.original.phone].filter(Boolean).join(" · ") || "—" },
    { accessorKey: "leadTimeDays", header: "Entrega", meta: { sortField: "leadTimeDays" }, cell: ({ getValue }) => getValue<number>() != null ? `${getValue<number>()} días` : "—" },
    { id: "s", header: "Estado", cell: ({ row }) => <StatusBadge label={row.original.active ? "Activo" : "Inactivo"} tone={row.original.active ? "success" : "neutral"} /> },
  ];
  return (
    <>
      <PageHeader title="Proveedores" description="Fabricantes y proveedores de materiales. No tienen acceso al sistema."
        actions={can("SUPPLIERS_MANAGE") && <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" />Nuevo proveedor</Button>} />
      <div className="card">
        <FilterBar>
          <SearchInput value={q} onChange={setQ} placeholder="Nombre, contacto, especialidad" className="sm:w-80" />
          <Select value={active} onChange={(e) => setActive(e.target.value)} className="sm:w-36" aria-label="Estado"><option value="true">Activos</option><option value="false">Inactivos</option><option value="">Todos</option></Select>
        </FilterBar>
        <DataTable columns={columns} data={query.data?.content} loading={query.isFetching} error={query.error ? (query.error as Error).message : null} onRetry={() => query.refetch()}
          page={page} totalPages={query.data?.totalPages} totalElements={query.data?.totalElements} onPageChange={setPage} sort={sort} onSortChange={setSort}
          onRowClick={(s) => router.push(`/proveedores/${s.id}`)} rowKey={(s) => s.id} empty={<EmptyState title="Sin proveedores" />} />
      </div>
      <Modal open={creating} onOpenChange={setCreating} title="Nuevo proveedor" size="lg">
        <SupplierForm onCancel={() => setCreating(false)} onSaved={(s) => { setCreating(false); router.push(`/proveedores/${s.id}`); }} />
      </Modal>
    </>
  );
}
