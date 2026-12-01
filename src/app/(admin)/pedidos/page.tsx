"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { api } from "@/lib/api";
import { date, money } from "@/lib/format";
import { financialStatus, orderStatus } from "@/lib/labels";
import type { OrderListItem, Page } from "@/types/api";
import { PageHeader } from "@/components/layout/app-shell";
import { DataTable, FilterBar, SearchInput, type SortState } from "@/components/ui/data-table";
import { Input, Select } from "@/components/ui/field";
import { EmptyState, StatusBadge } from "@/components/ui/feedback";
import { useSession } from "@/providers/session";

export default function OrdersPage() {
  const router = useRouter();
  const { can } = useSession();
  const [q, setQ] = React.useState("");
  const [status, setStatus] = React.useState("");
  const [fin, setFin] = React.useState("");
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");
  const [page, setPage] = React.useState(0);
  const [sort, setSort] = React.useState<SortState>({ field: "createdAt", dir: "desc" });
  React.useEffect(() => setPage(0), [q, status, fin, from, to]);
  const query = useQuery({
    queryKey: ["orders", { q, status, fin, from, to, page, sort }], placeholderData: (p) => p,
    queryFn: () => api<Page<OrderListItem>>("/orders", { query: { q, status, financialStatus: fin, from, to, page, sort: sort ? `${sort.field},${sort.dir}` : undefined } }),
  });
  const money_ = can("CUSTOMER_PAYMENTS_VIEW");
  const columns: ColumnDef<OrderListItem, unknown>[] = [
    { accessorKey: "folio", header: "Pedido", meta: { sortField: "folio" }, cell: ({ getValue }) => <span className="num font-medium">{getValue<string>()}</span> },
    { accessorKey: "customerName", header: "Cliente" },
    { accessorKey: "createdAt", header: "Fecha", meta: { sortField: "createdAt" }, cell: ({ getValue }) => date(getValue<string>()) },
    { accessorKey: "total", header: "Total", meta: { sortField: "total", align: "right" }, cell: ({ getValue }) => money(getValue<number>()) },
    ...(money_ ? [
      { accessorKey: "totalPaid", header: "Cobrado", meta: { align: "right" }, cell: ({ getValue }) => money(getValue<number>()) } as ColumnDef<OrderListItem, unknown>,
      { accessorKey: "balance", header: "Saldo", meta: { sortField: "balance", align: "right" }, cell: ({ getValue }) => <b>{money(getValue<number>())}</b> } as ColumnDef<OrderListItem, unknown>,
    ] : []),
    { accessorKey: "estimatedDelivery", header: "Entrega", meta: { sortField: "estimatedDelivery" }, cell: ({ getValue }) => date(getValue<string>()) },
    { id: "status", header: "Fabricación", cell: ({ row }) => <StatusBadge label={orderStatus[row.original.status].label} tone={orderStatus[row.original.status].tone} /> },
    { id: "fin", header: "Pago", cell: ({ row }) => <StatusBadge label={financialStatus[row.original.financialStatus].label} tone={financialStatus[row.original.financialStatus].tone} /> },
  ];
  return (
    <>
      <PageHeader title="Pedidos" description="Seguimiento comercial: el estado de fabricación es independiente del estado de pago." />
      <div className="card">
        <FilterBar>
          <SearchInput value={q} onChange={setQ} placeholder="Folio o cliente" className="sm:w-64" />
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="sm:w-52" aria-label="Estado de fabricación">
            <option value="">Todos los estados</option>{Object.entries(orderStatus).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </Select>
          <Select value={fin} onChange={(e) => setFin(e.target.value)} className="sm:w-48" aria-label="Estado de pago">
            <option value="">Todos los pagos</option>{Object.entries(financialStatus).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </Select>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="sm:w-40" aria-label="Desde" />
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="sm:w-40" aria-label="Hasta" />
        </FilterBar>
        <DataTable columns={columns} data={query.data?.content} loading={query.isFetching} error={query.error ? (query.error as Error).message : null} onRetry={() => query.refetch()}
          page={page} totalPages={query.data?.totalPages} totalElements={query.data?.totalElements} onPageChange={setPage} sort={sort} onSortChange={setSort}
          onRowClick={(o) => router.push(`/pedidos/${o.id}`)} rowKey={(o) => o.id} empty={<EmptyState title="Sin pedidos" description="Los pedidos se crean al convertir una cotización aceptada." />} />
      </div>
    </>
  );
}
