"use client";

import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Banknote } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { date, money } from "@/lib/format";
import { orderStatus, paymentMethod } from "@/lib/labels";
import type { CustomerLedger, LedgerEntry, Page, Payable, Payment } from "@/types/api";
import { PageHeader } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, LoadingSkeleton, StatusBadge } from "@/components/ui/feedback";
import { Field, Select } from "@/components/ui/field";
import { Pagination } from "@/components/ui/data-table";
import { Tabs } from "@/components/ui/tabs";
import { ConfirmDialog, Drawer } from "@/components/ui/overlay";
import { PayablesTable, PaymentHistory } from "@/components/commercial/lists";
import { PaymentForm } from "@/components/commercial/payment-form";
import { CustomerSelector, type CustomerRefValue } from "@/components/commercial/customer-selector";
import { useAllSuppliers } from "@/hooks/use-catalog";
import { useSession } from "@/providers/session";
import { cn } from "@/lib/utils";

function Kpi({ label, value, hint, accent }: { label: string; value?: number; hint?: string; accent?: boolean }) {
  return (
    <div className={cn("card px-5 py-4", accent && "border-coffee/30")}>
      <p className="text-xs text-stone">{label}</p>
      <p className="num mt-1 font-serif text-[28px] text-coffee">{value == null ? "—" : money(value)}</p>
      {hint && <p className="mt-1 text-[11px] text-stone">{hint}</p>}
    </div>
  );
}

function LedgerTable({ rows, canVoid, onVoid }: { rows: LedgerEntry[]; canVoid: boolean; onVoid: (e: LedgerEntry) => void }) {
  if (!rows.length) return <EmptyState title="Sin pagos registrados" description="Los abonos aparecerán aquí con el acumulado de cada pedido." />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-ivory text-left text-xs text-stone">
          <tr>
            <th className="px-4 py-2">Fecha</th><th className="px-4 py-2">Folio</th><th className="px-4 py-2">Cliente</th><th className="px-4 py-2">Pedido</th>
            <th className="px-4 py-2">Método</th><th className="px-4 py-2 text-right">Importe</th><th className="px-4 py-2 text-right">Pagado acumulado</th>
            <th className="px-4 py-2 text-right">Saldo</th><th className="px-4 py-2" />
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r) => (
            <tr key={r.paymentId} className={cn(r.status === "VOIDED" && "text-stone line-through decoration-stone/50")}>
              <td className="px-4 py-2">{date(r.paymentDate)}</td>
              <td className="num px-4 py-2">{r.folio}</td>
              <td className="px-4 py-2">{r.customerName}</td>
              <td className="px-4 py-2"><Link href={`/pedidos/${r.orderId}`} className="num text-coffee hover:underline">{r.orderFolio}</Link></td>
              <td className="px-4 py-2">{paymentMethod[r.method] ?? r.method}{r.reference && <span className="block text-xs text-stone">{r.reference}</span>}</td>
              <td className="num px-4 py-2 text-right">{money(r.amount)}</td>
              <td className="num px-4 py-2 text-right">{money(r.paidAfter)}</td>
              <td className="num px-4 py-2 text-right font-medium">{money(r.balanceAfter)}</td>
              <td className="px-4 py-2 text-right no-underline">
                {r.status === "VOIDED" ? <span className="inline-block no-underline" title={r.voidReason}><StatusBadge label="Anulado" tone="neutral" /></span>
                  : canVoid && <Button size="sm" variant="ghost" className="text-danger" onClick={() => onVoid(r)}>Anular</Button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function PaymentsPage() {
  const { can } = useSession();
  const qc = useQueryClient();
  const [customer, setCustomer] = React.useState<CustomerRefValue | null>(null);
  const [payOrder, setPayOrder] = React.useState<string>("");
  const [drawer, setDrawer] = React.useState(false);
  const [voiding, setVoiding] = React.useState<{ id: number; folio: string; amount: number; type: "customers" | "suppliers" } | null>(null);
  const [supplierId, setSupplierId] = React.useState("");
  const [spPage, setSpPage] = React.useState(0);
  const canCustomers = can("CUSTOMER_PAYMENTS_VIEW");
  const canSuppliers = can("SUPPLIER_PAYMENTS_VIEW");
  const suppliers = useAllSuppliers(canSuppliers);

  const ledger = useQuery({ queryKey: ["payments", "ledger", customer?.id ?? null], enabled: canCustomers,
    queryFn: () => api<CustomerLedger>("/payments/customer-ledger", { query: { customerId: customer?.id } }) });
  const payables = useQuery({ queryKey: ["payments", "payables", supplierId], enabled: canSuppliers, queryFn: () => api<Payable[]>("/payments/payables", { query: { supplierId } }) });
  const sps = useQuery({ queryKey: ["payments", "suppliers", supplierId, spPage], enabled: canSuppliers, queryFn: () => api<Page<Payment>>("/payments/suppliers", { query: { supplierId, page: spPage } }) });
  const voidPay = useMutation({
    mutationFn: ({ id, type, reason }: { id: number; type: string; reason: string }) => api(`/payments/${type}/${id}/void`, { method: "POST", body: { reason } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["payments"] }); qc.invalidateQueries({ queryKey: ["orders"] }); qc.invalidateQueries({ queryKey: ["order"] }); setVoiding(null); toast.success("Pago anulado"); },
  });
  const openOrders = ledger.data?.orders.filter((o) => o.balance > 0) ?? [];
  const selectedOrder = openOrders.find((o) => String(o.orderId) === payOrder);

  return (
    <>
      <PageHeader title="Pagos" description="Anticipos y abonos de clientes. Los pagos no se editan: para corregir, anula el movimiento y regístralo de nuevo."
        actions={can("CUSTOMER_PAYMENTS_REGISTER") && <Button onClick={() => { setPayOrder(openOrders.length === 1 ? String(openOrders[0].orderId) : ""); setDrawer(true); }}><Banknote className="h-4 w-4" />REGISTRAR ABONO</Button>} />

      <Tabs tabs={[
        { value: "clientes", label: "Clientes", hidden: !canCustomers, content: (
          <div className="space-y-5">
            <Card><div className="p-5"><Field label="Cliente" hint="Vacío = todos los clientes"><CustomerSelector value={customer} onChange={setCustomer} /></Field></div></Card>
            <div className="grid gap-3 sm:grid-cols-2">
              <Kpi label="Anticipos y abonos pagados" value={ledger.data?.indicators.advancePaid} hint="Suma de pagos válidos de pedidos activos" />
              <Kpi label="Saldo pendiente" value={ledger.data?.indicators.balance} hint="Total de pedidos activos menos lo pagado" accent />
            </div>
            {ledger.data && ledger.data.orders.length > 0 && (
              <Card title="Pedidos">
                <ul className="divide-y divide-line">
                  {ledger.data.orders.map((o) => (
                    <li key={o.orderId} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                      <div><Link href={`/pedidos/${o.orderId}`} className="num font-medium text-coffee hover:underline">{o.orderFolio}</Link> <span className="text-stone">· {o.customerName}</span>
                        <span className="ml-2"><StatusBadge label={orderStatus[o.status]?.label ?? o.status} tone={orderStatus[o.status]?.tone} /></span></div>
                      <div className="num flex gap-5 text-right"><span>Total {money(o.total)}</span><span className="text-stone">Pagado {money(o.paid)}</span><span className="font-semibold">Saldo {money(o.balance)}</span></div>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
            <Card title="Historial de pagos" description="Más reciente primero. El acumulado y el saldo corresponden al pedido después de cada pago.">
              {ledger.data ? <LedgerTable rows={ledger.data.history} canVoid={can("PAYMENTS_VOID")} onVoid={(e) => setVoiding({ id: e.paymentId, folio: e.folio, amount: e.amount, type: "customers" })} /> : <LoadingSkeleton />}
            </Card>
          </div>
        ) },
        { value: "proveedores", label: "Proveedores", hidden: !canSuppliers, content: (
          <div className="space-y-5">
            <Card>
              <div className="flex flex-wrap gap-3 px-4 py-3">
                <Select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="sm:w-64" aria-label="Proveedor"><option value="">Todos los proveedores</option>{suppliers.data?.map((x) => <option key={x.id} value={x.id}>{x.tradeName}</option>)}</Select>
              </div>
              {payables.data ? <PayablesTable rows={payables.data} /> : <LoadingSkeleton />}
            </Card>
            <Card title="Pagos a proveedores">
              {sps.data ? <><PaymentHistory payments={sps.data.content} canVoid={can("PAYMENTS_VOID")} onVoid={(p) => setVoiding({ id: p.id, folio: p.folio, amount: p.amount, type: "suppliers" })} />
                {sps.data.totalPages > 1 && <Pagination page={spPage} totalPages={sps.data.totalPages} totalElements={sps.data.totalElements} onPageChange={setSpPage} />}</> : <LoadingSkeleton />}
            </Card>
          </div>
        ) },
      ]} />

      <Drawer open={drawer} onOpenChange={setDrawer} title="Registrar abono" description={customer ? customer.name : "Selecciona el pedido"}>
        {drawer && (
          <div className="space-y-4">
            <Field label="Pedido" required hint={openOrders.length === 0 ? "No hay pedidos con saldo pendiente." : undefined}>
              <Select value={payOrder} onChange={(e) => setPayOrder(e.target.value)}>
                <option value="">Selecciona…</option>
                {openOrders.map((o) => <option key={o.orderId} value={o.orderId}>{o.orderFolio} · {o.customerName} · saldo {money(o.balance)}</option>)}
              </Select>
            </Field>
            {selectedOrder && (
              <PaymentForm key={selectedOrder.orderId} orderId={selectedOrder.orderId} type="customer" balance={selectedOrder.balance} onCancel={() => setDrawer(false)}
                onSaved={(p) => { qc.invalidateQueries({ queryKey: ["payments"] }); qc.invalidateQueries({ queryKey: ["orders"] }); qc.invalidateQueries({ queryKey: ["order"] }); setDrawer(false); toast.success("Abono registrado", { description: `${p.folio} · ${money(p.amount)}` }); }} />
            )}
          </div>
        )}
      </Drawer>
      <ConfirmDialog open={!!voiding} onOpenChange={(v) => !v && setVoiding(null)} title={`Anular ${voiding?.folio ?? ""}`} danger requireReason reasonLabel="Motivo de la anulación" confirmLabel="Anular"
        description={voiding ? `Importe ${money(voiding.amount)}. El movimiento se conserva como anulado y el saldo se recalcula.` : ""} loading={voidPay.isPending}
        onConfirm={(r) => voiding && voidPay.mutate({ id: voiding.id, type: voiding.type, reason: r! })} />
    </>
  );
}
