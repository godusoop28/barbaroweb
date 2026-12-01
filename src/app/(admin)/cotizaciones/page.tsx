"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { FilePlus2 } from "lucide-react";
import { api } from "@/lib/api";
import { date, money } from "@/lib/format";
import { quotationStatus } from "@/lib/labels";
import type { Page, QuotationListItem } from "@/types/api";
import { PageHeader } from "@/components/layout/app-shell";
import { DataTable, FilterBar, SearchInput, type SortState } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { EmptyState, StatusBadge } from "@/components/ui/feedback";
import { useSession } from "@/providers/session";

export default function QuotationsPage() {
  const router = useRouter();
  const { can } = useSession();
  const [q, setQ] = React.useState("");
  const [status, setStatus] = React.useState("");
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");
  const [page, setPage] = React.useState(0);
  const [sort, setSort] = React.useState<SortState>({ field: "createdAt", dir: "desc" });
  React.useEffect(() => setPage(0), [q, status, from, to]);
  const query = useQuery({
    queryKey: ["quotations", { q, status, from, to, page, sort }], placeholderData: (p) => p,
    queryFn: () => api<Page<QuotationListItem>>("/quotations", { query: { q, status, from, to, page, sort: sort ? `${sort.field},${sort.dir}` : undefined } }),
  });
  const columns: ColumnDef<QuotationListItem, unknown>[] = [
    { accessorKey: "folio", header: "Folio", meta: { sortField: "folio" }, cell: ({ getValue }) => <span className="num font-medium">{getValue<string>()}</span> },
    { accessorKey: "customerName", header: "Cliente" },
    { accessorKey: "quoteDate", header: "Fecha", meta: { sortField: "quoteDate" }, cell: ({ getValue }) => date(getValue<string>()) },
    { accessorKey: "validUntil", header: "Vigencia", meta: { sortField: "validUntil" }, cell: ({ getValue }) => date(getValue<string>()) },
    { accessorKey: "itemsCount", header: "Partidas", meta: { align: "right" } },
    { accessorKey: "total", header: "Total", meta: { sortField: "total", align: "right" }, cell: ({ getValue }) => money(getValue<number>()) },
    { accessorKey: "status", header: "Estado", cell: ({ row }) => { const s = quotationStatus[row.original.status]; return <StatusBadge label={s.label} tone={s.tone} />; } },
    { id: "order", header: "Pedido", cell: ({ row }) => row.original.orderFolio ? <span className="num text-taupe">{row.original.orderFolio}</span> : "—" },
  ];
  return (
    <>
      <PageHeader title="Cotizaciones" description="Historial de cotizaciones. Una cotización emitida no se modifica: se crea una revisión."
        actions={can("QUOTATIONS_CREATE") && <Link href="/cotizaciones/nueva"><Button><FilePlus2 className="h-4 w-4" />Crear cotización</Button></Link>} />
      <div className="card">
        <FilterBar>
          <SearchInput value={q} onChange={setQ} placeholder="Folio o cliente" className="sm:w-72" />
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="sm:w-52" aria-label="Estado">
            <option value="">Todos los estados</option>
            {Object.entries(quotationStatus).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </Select>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="sm:w-40" aria-label="Desde" />
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="sm:w-40" aria-label="Hasta" />
        </FilterBar>
        <DataTable columns={columns} data={query.data?.content} loading={query.isFetching} error={query.error ? (query.error as Error).message : null} onRetry={() => query.refetch()}
          page={page} totalPages={query.data?.totalPages} totalElements={query.data?.totalElements} onPageChange={setPage} sort={sort} onSortChange={setSort}
          onRowClick={(r) => router.push(`/cotizaciones/${r.id}`)} rowKey={(r) => r.id}
          empty={<EmptyState title="Sin cotizaciones" description="Crea la primera cotización desde un producto o con el botón superior." />} />
      </div>
    </>
  );
}
