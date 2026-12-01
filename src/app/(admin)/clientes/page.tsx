"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { api } from "@/lib/api";
import { date } from "@/lib/format";
import type { Customer, Page } from "@/types/api";
import { PageHeader } from "@/components/layout/app-shell";
import { DataTable, FilterBar, SearchInput, type SortState } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { EmptyState, StatusBadge } from "@/components/ui/feedback";
import { Modal } from "@/components/ui/overlay";
import { CustomerForm } from "@/components/commercial/customer-selector";

export default function CustomersPage() {
  const router = useRouter();
  const [q, setQ] = React.useState("");
  const [active, setActive] = React.useState("true");
  const [page, setPage] = React.useState(0);
  const [sort, setSort] = React.useState<SortState>({ field: "name", dir: "asc" });
  const [creating, setCreating] = React.useState(false);
  React.useEffect(() => setPage(0), [q, active]);
  const query = useQuery({
    queryKey: ["customers", { q, active, page, sort }], placeholderData: (p) => p,
    queryFn: () => api<Page<Customer>>("/customers", { query: { q, active, page, sort: sort ? `${sort.field},${sort.dir}` : undefined } }),
  });
  const columns: ColumnDef<Customer, unknown>[] = [
    { accessorKey: "displayName", header: "Cliente", meta: { sortField: "name" }, cell: ({ getValue }) => <span className="font-medium">{getValue<string>()}</span> },
    { accessorKey: "phone", header: "Teléfono", cell: ({ row }) => row.original.phone ?? row.original.whatsapp ?? "—" },
    { accessorKey: "email", header: "Correo", cell: ({ getValue }) => getValue<string>() ?? "—" },
    { accessorKey: "city", header: "Ciudad", meta: { sortField: "city" }, cell: ({ row }) => [row.original.city, row.original.state].filter(Boolean).join(", ") || "—" },
    { accessorKey: "createdAt", header: "Registro", meta: { sortField: "createdAt" }, cell: ({ getValue }) => date(getValue<string>()) },
    { id: "status", header: "Estado", cell: ({ row }) => <StatusBadge label={row.original.active ? "Activo" : "Inactivo"} tone={row.original.active ? "success" : "neutral"} /> },
  ];
  return (
    <>
      <PageHeader title="Clientes" description="Busca por nombre, teléfono, correo o folio de cotización/pedido."
        actions={<Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" />Nuevo cliente</Button>} />
      <div className="card">
        <FilterBar>
          <SearchInput value={q} onChange={setQ} placeholder="Nombre, teléfono, correo o folio" className="sm:w-80" />
          <Select value={active} onChange={(e) => setActive(e.target.value)} className="sm:w-36" aria-label="Estado"><option value="true">Activos</option><option value="false">Inactivos</option><option value="">Todos</option></Select>
        </FilterBar>
        <DataTable columns={columns} data={query.data?.content} loading={query.isFetching} error={query.error ? (query.error as Error).message : null} onRetry={() => query.refetch()}
          page={page} totalPages={query.data?.totalPages} totalElements={query.data?.totalElements} onPageChange={setPage} sort={sort} onSortChange={setSort}
          onRowClick={(c) => router.push(`/clientes/${c.id}`)} rowKey={(c) => c.id} empty={<EmptyState title="Sin clientes" description="Registra el primer cliente." />} />
      </div>
      <Modal open={creating} onOpenChange={setCreating} title="Nuevo cliente" size="lg">
        <CustomerForm onCancel={() => setCreating(false)} onSaved={(c) => { setCreating(false); router.push(`/clientes/${c.id}`); }} />
      </Modal>
    </>
  );
}
