"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { money, monthStartISO, todayISO } from "@/lib/format";
import { financialStatus, paymentMethod } from "@/lib/labels";
import type { FinanceSummary, Page, Payable, Payment, Receivable } from "@/types/api";
import { PageHeader } from "@/components/layout/app-shell";
import { Card, LoadingSkeleton } from "@/components/ui/feedback";
import { Field, Input, Select } from "@/components/ui/field";
import { Pagination, SearchInput } from "@/components/ui/data-table";
import { Tabs } from "@/components/ui/tabs";
import { ConfirmDialog } from "@/components/ui/overlay";
import { PayablesTable, PaymentHistory, ReceivablesTable } from "@/components/commercial/lists";
import { useAllSuppliers } from "@/hooks/use-catalog";
import { useSession } from "@/providers/session";

function Kpi({ label, value, hint }: { label: string; value?: number; hint?: string }) {
  return (
    <div className="card px-5 py-4">
      <p className="text-xs text-stone">{label}</p>
      <p className="num mt-1 font-serif text-[26px] text-coffee">{value == null ? "—" : money(value)}</p>
      {hint && <p className="mt-1 text-[11px] text-stone">{hint}</p>}
    </div>
  );
}

export default function PaymentsCenterPage() {
  const { can } = useSession();
  const qc = useQueryClient();
  const [from, setFrom] = React.useState(monthStartISO());
  const [to, setTo] = React.useState(todayISO());
  const [q, setQ] = React.useState("");
  const [fin, setFin] = React.useState("");
  const [supplierId, setSupplierId] = React.useState("");
  const [method, setMethod] = React.useState("");
  const [cpPage, setCpPage] = React.useState(0);
  const [spPage, setSpPage] = React.useState(0);
  const [voiding, setVoiding] = React.useState<Payment | null>(null);
  const suppliers = useAllSuppliers(can("SUPPLIER_PAYMENTS_VIEW"));

  const summary = useQuery({ queryKey: ["payments", "summary", from, to], queryFn: () => api<FinanceSummary>("/payments/summary", { query: { from, to } }) });
  const receivables = useQuery({ queryKey: ["payments", "receivables", q, fin], enabled: can("CUSTOMER_PAYMENTS_VIEW"), queryFn: () => api<Receivable[]>("/payments/receivables", { query: { q, financialStatus: fin } }) });
  const payables = useQuery({ queryKey: ["payments", "payables", q, supplierId], enabled: can("SUPPLIER_PAYMENTS_VIEW"), queryFn: () => api<Payable[]>("/payments/payables", { query: { q, supplierId } }) });
  const cps = useQuery({ queryKey: ["payments", "customers", from, to, method, cpPage], enabled: can("CUSTOMER_PAYMENTS_VIEW"), queryFn: () => api<Page<Payment>>("/payments/customers", { query: { from, to, method, page: cpPage } }) });
  const sps = useQuery({ queryKey: ["payments", "suppliers", from, to, method, supplierId, spPage], enabled: can("SUPPLIER_PAYMENTS_VIEW"), queryFn: () => api<Page<Payment>>("/payments/suppliers", { query: { from, to, method, supplierId, page: spPage } }) });
  const voidPay = useMutation({
    mutationFn: ({ p, reason }: { p: Payment; reason: string }) => api(`/payments/${p.type === "CUSTOMER" ? "customers" : "suppliers"}/${p.id}/void`, { method: "POST", body: { reason } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["payments"] }); qc.invalidateQueries({ queryKey: ["orders"] }); setVoiding(null); toast.success("Movimiento anulado"); },
  });
  const s = summary.data;

  return (
    <>
      <PageHeader title="Anticipos y pagos" description="Cuentas por cobrar a clientes y por pagar a proveedores. Los movimientos se registran desde cada pedido." />
      <div className="card mb-5 flex flex-wrap items-end gap-3 px-5 py-4">
        <Field label="Periodo desde" className="w-40"><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="Hasta" className="w-40"><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        <Field label="Método" className="w-40"><Select value={method} onChange={(e) => setMethod(e.target.value)}><option value="">Todos</option>{Object.entries(paymentMethod).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
      </div>
      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {s?.receivableTotal !== undefined && <Kpi label="Pendiente por cobrar" value={s.receivableTotal} hint="Saldo de pedidos activos" />}
        {s?.payableTotal !== undefined && <Kpi label="Pendiente por pagar" value={s.payableTotal} hint="Saldo con proveedores" />}
        {s?.collectedInPeriod !== undefined && <Kpi label="Cobros del periodo" value={s.collectedInPeriod} />}
        {s?.paidInPeriod !== undefined && <Kpi label="Pagos del periodo" value={s.paidInPeriod} />}
        {s?.difference !== undefined && s.difference !== null && <Kpi label="Diferencia cobros − pagos" value={s.difference} hint="No es utilidad neta" />}
      </div>
      <Tabs tabs={[
        { value: "cobrar", label: "Cuentas por cobrar", hidden: !can("CUSTOMER_PAYMENTS_VIEW"), content: (
          <Card>
            <div className="flex flex-wrap gap-3 border-b border-line px-4 py-3">
              <SearchInput value={q} onChange={setQ} placeholder="Pedido o cliente" className="sm:w-64" />
              <Select value={fin} onChange={(e) => setFin(e.target.value)} className="sm:w-48" aria-label="Estado financiero"><option value="">Todos</option>{Object.entries(financialStatus).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select>
            </div>
            {receivables.data ? <ReceivablesTable rows={receivables.data} /> : <LoadingSkeleton />}
          </Card>
        ) },
        { value: "pagar", label: "Cuentas por pagar", hidden: !can("SUPPLIER_PAYMENTS_VIEW"), content: (
          <Card>
            <div className="flex flex-wrap gap-3 border-b border-line px-4 py-3">
              <SearchInput value={q} onChange={setQ} placeholder="Pedido o proveedor" className="sm:w-64" />
              <Select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="sm:w-56" aria-label="Proveedor"><option value="">Todos los proveedores</option>{suppliers.data?.map((x) => <option key={x.id} value={x.id}>{x.tradeName}</option>)}</Select>
            </div>
            {payables.data ? <PayablesTable rows={payables.data} /> : <LoadingSkeleton />}
          </Card>
        ) },
        { value: "cobros", label: "Cobros registrados", hidden: !can("CUSTOMER_PAYMENTS_VIEW"), content: (
          <Card>{cps.data ? <><PaymentHistory payments={cps.data.content} canVoid={can("PAYMENTS_VOID")} onVoid={setVoiding} />
            {cps.data.totalPages > 1 && <Pagination page={cpPage} totalPages={cps.data.totalPages} totalElements={cps.data.totalElements} onPageChange={setCpPage} />}</> : <LoadingSkeleton />}</Card>
        ) },
        { value: "pagos", label: "Pagos a proveedores", hidden: !can("SUPPLIER_PAYMENTS_VIEW"), content: (
          <Card>{sps.data ? <><PaymentHistory payments={sps.data.content} canVoid={can("PAYMENTS_VOID")} onVoid={setVoiding} />
            {sps.data.totalPages > 1 && <Pagination page={spPage} totalPages={sps.data.totalPages} totalElements={sps.data.totalElements} onPageChange={setSpPage} />}</> : <LoadingSkeleton />}</Card>
        ) },
      ]} />
      <ConfirmDialog open={!!voiding} onOpenChange={(v) => !v && setVoiding(null)} title={`Anular ${voiding?.folio ?? ""}`} danger requireReason reasonLabel="Motivo de la anulación" confirmLabel="Anular"
        description={voiding ? `Importe ${money(voiding.amount)}. El movimiento se conserva como anulado.` : ""} loading={voidPay.isPending} onConfirm={(r) => voiding && voidPay.mutate({ p: voiding, reason: r! })} />
    </>
  );
}
