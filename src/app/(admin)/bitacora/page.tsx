"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { api } from "@/lib/api";
import { dateTime } from "@/lib/format";
import type { AuditEntry, Page } from "@/types/api";
import { PageHeader } from "@/components/layout/app-shell";
import { DataTable, FilterBar } from "@/components/ui/data-table";
import { Input, Select } from "@/components/ui/field";

const ENTITIES: Record<string, string> = { USER: "Usuarios", ROLE: "Roles", PRODUCT: "Productos", MATERIAL: "Materiales", PRICING_RULE: "Reglas de precio", CATEGORY: "Categorías", CUSTOMER: "Clientes", SUPPLIER: "Proveedores", QUOTATION: "Cotizaciones", ORDER: "Pedidos y pagos", SETTINGS: "Configuración", IMPORT: "Importaciones" };

export default function AuditPage() {
  const [entityType, setEntityType] = React.useState("");
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");
  const [page, setPage] = React.useState(0);
  React.useEffect(() => setPage(0), [entityType, from, to]);
  const q = useQuery({ queryKey: ["audit", { entityType, from, to, page }], placeholderData: (p) => p, queryFn: () => api<Page<AuditEntry>>("/audit", { query: { entityType, from, to, page, size: 50 } }) });
  const columns: ColumnDef<AuditEntry, unknown>[] = [
    { accessorKey: "createdAt", header: "Fecha", cell: ({ getValue }) => <span className="whitespace-nowrap text-xs">{dateTime(getValue<string>())}</span> },
    { accessorKey: "userEmail", header: "Usuario", cell: ({ getValue }) => <span className="text-xs">{getValue<string>() ?? "Sistema"}</span> },
    { accessorKey: "entityType", header: "Área", cell: ({ getValue }) => ENTITIES[getValue<string>()] ?? getValue<string>() },
    { accessorKey: "description", header: "Operación" },
  ];
  return (
    <>
      <PageHeader title="Bitácora" description="Registro de operaciones relevantes. No incluye contraseñas ni datos sensibles." />
      <div className="card">
        <FilterBar>
          <Select value={entityType} onChange={(e) => setEntityType(e.target.value)} className="sm:w-56" aria-label="Área"><option value="">Todas las áreas</option>{Object.entries(ENTITIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="sm:w-40" aria-label="Desde" />
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="sm:w-40" aria-label="Hasta" />
        </FilterBar>
        <DataTable columns={columns} data={q.data?.content} loading={q.isFetching} error={q.error ? (q.error as Error).message : null} onRetry={() => q.refetch()}
          page={page} totalPages={q.data?.totalPages} totalElements={q.data?.totalElements} onPageChange={setPage} rowKey={(r) => r.id} />
      </div>
    </>
  );
}
