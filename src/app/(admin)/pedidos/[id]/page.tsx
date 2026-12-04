"use client";

import * as React from "react";
import { use } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Banknote, FileDown, Pencil, Plus, Ruler, Truck } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { date, dateTime, money } from "@/lib/format";
import { assignmentStatus, financialStatus, orderStatus } from "@/lib/labels";
import type { Assignment, OrderDetail, OrderStatus, Payment } from "@/types/api";
import { PageHeader } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Alert, Card, ErrorState, KeyValue, LoadingSkeleton, StatusBadge } from "@/components/ui/feedback";
import { CurrencyInput, Field, Input, Select, Textarea } from "@/components/ui/field";
import { ConfirmDialog, Drawer, Modal } from "@/components/ui/overlay";
import { Tabs } from "@/components/ui/tabs";
import { ItemComponents } from "@/components/commercial/item-components";
import { Thumb } from "@/components/catalog/media";
import { PaymentForm } from "@/components/commercial/payment-form";
import { PaymentHistory } from "@/components/commercial/lists";
import { PdfOptionsDialog } from "@/components/commercial/pdf-options";
import { useAllSuppliers } from "@/hooks/use-catalog";
import { useSession } from "@/providers/session";
import { cn } from "@/lib/utils";

const FLOW: OrderStatus[] = ["PENDING_CONFIRMATION", "CONFIRMED", "IN_PRODUCTION", "READY_FOR_DELIVERY", "DELIVERED"];

function OrderStatusTimeline({ status }: { status: OrderStatus }) {
  const idx = FLOW.indexOf(status);
  return (
    <ol className="flex flex-wrap items-center gap-2" aria-label="Avance del pedido">
      {FLOW.map((s, i) => (
        <li key={s} className="flex items-center gap-2">
          <span className={cn("flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs", status === "CANCELLED" ? "border-line text-stone" : i < idx ? "border-success/30 bg-success-soft text-success" : i === idx ? "border-coffee bg-coffee text-warm" : "border-line text-stone")}>
            <span aria-hidden>{i < idx && status !== "CANCELLED" ? "✓" : i + 1}</span>{orderStatus[s].label}
          </span>
          {i < FLOW.length - 1 && <ArrowRight className="h-3 w-3 text-sand" aria-hidden />}
        </li>
      ))}
    </ol>
  );
}

function BalanceSummary({ o }: { o: OrderDetail }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {[["Total del pedido", money(o.total)], ["Anticipo requerido", money(o.advanceRequired)], ["Pagado", o.totalPaid != null ? money(o.totalPaid) : "—"], ["Saldo pendiente", o.balance != null ? money(o.balance) : "—"]].map(([l, v], i) => (
        <div key={l} className={cn("card px-5 py-4", i === 3 && "border-coffee/30")}>
          <p className="text-xs text-stone">{l}</p><p className="num mt-1 font-serif text-2xl text-coffee">{v}</p>
          {i === 1 && o.advancePending != null && o.advancePending > 0 && <p className="mt-1 text-xs text-warning">Falta {money(o.advancePending)} de anticipo</p>}
        </div>
      ))}
    </div>
  );
}

function AssignmentForm({ order, assignment, onDone }: { order: OrderDetail; assignment?: Assignment; onDone: () => void }) {
  const qc = useQueryClient();
  const suppliers = useAllSuppliers();
  const [v, setV] = React.useState({
    supplierId: assignment ? String(assignment.supplierId) : "", description: assignment?.description ?? "", agreedCost: assignment?.agreedCost != null ? String(assignment.agreedCost) : "",
    advanceRequired: assignment?.advanceRequired != null ? String(assignment.advanceRequired) : "", estimatedDelivery: assignment?.estimatedDelivery ?? "",
    conditions: assignment?.conditions ?? "", status: assignment?.status ?? "PENDING", itemIds: new Set(assignment?.itemIds ?? []),
  });
  const [error, setError] = React.useState<string | null>(null);
  const save = useMutation({
    mutationFn: () => {
      const body = { supplierId: Number(v.supplierId), description: v.description, agreedCost: Number(v.agreedCost), advanceRequired: v.advanceRequired ? Number(v.advanceRequired) : 0,
        estimatedDelivery: v.estimatedDelivery || null, conditions: v.conditions || null, status: v.status, itemIds: [...v.itemIds], version: assignment?.version };
      return assignment ? api(`/orders/${order.id}/suppliers/${assignment.id}`, { method: "PATCH", body }) : api(`/orders/${order.id}/suppliers`, { method: "POST", body });
    },
    meta: { silent: true },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["order", order.id] }); toast.success(assignment ? "Asignación actualizada" : "Proveedor asignado"); onDone(); },
    onError: (e: ApiError) => setError(e.message),
  });
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setError(null); if (!v.supplierId || !v.description || !(Number(v.agreedCost) > 0)) return setError("Proveedor, descripción y costo acordado son obligatorios."); save.mutate(); }}>
      {error && <Alert tone="danger">{error}</Alert>}
      <Field label="Proveedor" required><Select value={v.supplierId} disabled={!!assignment} onChange={(e) => setV({ ...v, supplierId: e.target.value })}><option value="">Selecciona…</option>{suppliers.data?.map((s) => <option key={s.id} value={s.id}>{s.tradeName}</option>)}</Select></Field>
      <Field label="Trabajos o materiales" required><Textarea rows={2} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Costo acordado" required><CurrencyInput value={v.agreedCost} onChange={(e) => setV({ ...v, agreedCost: e.target.value })} /></Field>
        <Field label="Anticipo requerido"><CurrencyInput value={v.advanceRequired} onChange={(e) => setV({ ...v, advanceRequired: e.target.value })} /></Field>
        <Field label="Fecha estimada de entrega"><Input type="date" value={v.estimatedDelivery} onChange={(e) => setV({ ...v, estimatedDelivery: e.target.value })} /></Field>
        <Field label="Estado"><Select value={v.status} onChange={(e) => setV({ ...v, status: e.target.value })}>{Object.entries(assignmentStatus).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}</Select></Field>
      </div>
      <Field label="Condiciones"><Input value={v.conditions} onChange={(e) => setV({ ...v, conditions: e.target.value })} /></Field>
      <fieldset><legend className="label">Partidas relacionadas</legend>
        <div className="space-y-1.5">{order.items.map((i) => (
          <label key={i.id} className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-[#402622]" checked={v.itemIds.has(i.id)}
            onChange={(e) => { const s = new Set(v.itemIds); if (e.target.checked) s.add(i.id); else s.delete(i.id); setV({ ...v, itemIds: s }); }} /><span className="num">{i.baseCode}</span> <span className="text-xs text-stone">{i.categoryName}</span></label>
        ))}</div>
      </fieldset>
      <div className="flex justify-end gap-2"><Button variant="outline" onClick={onDone}>Cancelar</Button><Button type="submit" loading={save.isPending}>Guardar</Button></div>
    </form>
  );
}

export default function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const qc = useQueryClient();
  const { can } = useSession();
  const q = useQuery({ queryKey: ["order", Number(id)], queryFn: () => api<OrderDetail>(`/orders/${id}`) });
  const cp = useQuery({ queryKey: ["order", Number(id), "cp"], enabled: can("CUSTOMER_PAYMENTS_VIEW"), queryFn: () => api<Payment[]>(`/orders/${id}/customer-payments`) });
  const sp = useQuery({ queryKey: ["order", Number(id), "sp"], enabled: can("SUPPLIER_PAYMENTS_VIEW"), queryFn: () => api<Payment[]>(`/orders/${id}/supplier-payments`) });
  const [payDrawer, setPayDrawer] = React.useState<null | "customer" | "supplier">(null);
  const [assign, setAssign] = React.useState<{ open: boolean; a?: Assignment }>({ open: false });
  const [voiding, setVoiding] = React.useState<Payment | null>(null);
  const [nextStatus, setNextStatus] = React.useState<OrderStatus | null>(null);
  const [editing, setEditing] = React.useState(false);
  const [pdfOpen, setPdfOpen] = React.useState(false);
  const [delivery, setDelivery] = React.useState({ estimatedDelivery: "", deliveryAddress: "", notes: "" });

  const invalidate = () => { qc.invalidateQueries({ queryKey: ["order", Number(id)] }); qc.invalidateQueries({ queryKey: ["orders"] }); qc.invalidateQueries({ queryKey: ["dashboard"] }); qc.invalidateQueries({ queryKey: ["payments"] }); };
  const status = useMutation({ mutationFn: ({ s, reason }: { s: OrderStatus; reason?: string }) => api(`/orders/${id}/status`, { method: "POST", body: { status: s, reason } }),
    onSuccess: () => { invalidate(); setNextStatus(null); toast.success("Estado actualizado"); } });
  const voidPay = useMutation({ mutationFn: ({ p, reason }: { p: Payment; reason: string }) => api(`/payments/${p.type === "CUSTOMER" ? "customers" : "suppliers"}/${p.id}/void`, { method: "POST", body: { reason } }),
    onSuccess: () => { invalidate(); setVoiding(null); toast.success("Movimiento anulado"); } });
  const update = useMutation({ mutationFn: () => api(`/orders/${id}`, { method: "PATCH", body: { estimatedDelivery: delivery.estimatedDelivery || null, deliveryAddress: delivery.deliveryAddress || null, notes: delivery.notes || null, version: q.data?.version } }),
    onSuccess: () => { invalidate(); setEditing(false); toast.success("Pedido actualizado"); } });

  if (q.error) return <ErrorState message={(q.error as Error).message} onRetry={() => q.refetch()} />;
  if (!q.data) return <LoadingSkeleton rows={10} />;
  const o = q.data;
  const canManage = can("ORDERS_MANAGE");
  const active = o.status !== "CANCELLED";

  return (
    <>
      <PageHeader eyebrow="Pedido" title={o.folio} description={`${o.customerName} · creado ${date(o.createdAt)}${o.quotationFolio ? ` · cotización ${o.quotationFolio}` : ""}`}
        actions={<>
          <StatusBadge label={financialStatus[o.financialStatus].label} tone={financialStatus[o.financialStatus].tone} className="self-center" />
          {can("CUSTOMER_PAYMENTS_REGISTER") && active && <Button onClick={() => setPayDrawer("customer")} disabled={o.balance != null && o.balance <= 0}><Banknote className="h-4 w-4" />REGISTRAR ABONO</Button>}
          <Button variant="outline" onClick={() => setPdfOpen(true)}><FileDown className="h-4 w-4" />PDF</Button>
          {can("SUPPLIER_PAYMENTS_REGISTER") && active && o.suppliers.length > 0 && <Button variant="outline" onClick={() => setPayDrawer("supplier")}><Truck className="h-4 w-4" />Pagar a proveedor</Button>}
          {canManage && active && <Button variant="outline" onClick={() => { setDelivery({ estimatedDelivery: o.estimatedDelivery ?? "", deliveryAddress: o.deliveryAddress ?? "", notes: o.notes ?? "" }); setEditing(true); }}><Pencil className="h-4 w-4" />Datos de entrega</Button>}
        </>} />

      <div className="card mb-5 flex flex-wrap items-center justify-between gap-4 px-5 py-4">
        <OrderStatusTimeline status={o.status} />
        {canManage && o.allowedStatuses.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {o.allowedStatuses.map((s) => <Button key={s} size="sm" variant={s === "CANCELLED" ? "ghost" : "secondary"} className={s === "CANCELLED" ? "text-danger" : ""} onClick={() => setNextStatus(s)}>{s === "CANCELLED" ? "Cancelar pedido" : `Pasar a «${orderStatus[s].label}»`}</Button>)}
          </div>
        )}
      </div>
      {o.status === "CANCELLED" && <Alert tone="danger" className="mb-5" title="Pedido cancelado">{o.cancelReason}</Alert>}
      {can("CUSTOMER_PAYMENTS_VIEW") && <div className="mb-5"><BalanceSummary o={o} /></div>}

      <Tabs tabs={[
        { value: "resumen", label: "Resumen", content: (
          <div className="grid gap-5 lg:grid-cols-2">
            <Card title="Datos del pedido"><dl className="grid grid-cols-2 gap-4 p-5">
              <KeyValue label="Fabricación" value={<StatusBadge label={orderStatus[o.status].label} tone={orderStatus[o.status].tone} />} />
              <KeyValue label="Pago" value={<StatusBadge label={financialStatus[o.financialStatus].label} tone={financialStatus[o.financialStatus].tone} />} />
              <KeyValue label="Entrega estimada" value={date(o.estimatedDelivery)} />
              <KeyValue label="Cotización de origen" value={o.quotationFolio ? <Link className="num text-coffee hover:underline" href={`/cotizaciones/${o.quotationId}`}>{o.quotationFolio}</Link> : "—"} />
              <KeyValue className="col-span-2" label="Dirección de entrega" value={o.deliveryAddress} />
              <KeyValue className="col-span-2" label="Observaciones" value={o.notes} />
            </dl></Card>
            <Card title="Importes"><dl className="space-y-2 p-5 text-sm">
              <div className="flex justify-between"><dt className="text-stone">Productos</dt><dd className="num">{money(o.productsSubtotal)}</dd></div>
              {o.discountAmount > 0 && <div className="flex justify-between"><dt className="text-stone">Descuentos</dt><dd className="num">−{money(o.discountAmount)}</dd></div>}
              {o.freightAmount > 0 && <div className="flex justify-between"><dt className="text-stone">Flete</dt><dd className="num">{money(o.freightAmount)}</dd></div>}
              {o.packagingAmount > 0 && <div className="flex justify-between"><dt className="text-stone">Emplaye</dt><dd className="num">{money(o.packagingAmount)}</dd></div>}
              <div className="flex justify-between"><dt className="text-stone">Subtotal (sin IVA)</dt><dd className="num">{money(o.subtotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-stone">{o.applyTax ? `IVA ${o.taxRate}%` : "IVA"}</dt><dd className="num">{o.applyTax ? money(o.taxAmount) : "Sin IVA"}</dd></div>
              <div className="flex justify-between border-t border-line pt-2 font-semibold text-coffee"><dt>Total</dt><dd className="num">{money(o.total)}</dd></div>
              {o.suppliersAgreedTotal != null && <><div className="flex justify-between pt-3"><dt className="text-stone">Costos acordados con proveedores</dt><dd className="num">{money(o.suppliersAgreedTotal)}</dd></div>
                <div className="flex justify-between"><dt className="text-stone">Pagado a proveedores</dt><dd className="num">{money(o.suppliersPaidTotal)}</dd></div>
                <div className="flex justify-between"><dt className="text-stone">Saldo con proveedores</dt><dd className="num">{money(o.suppliersBalance)}</dd></div></>}
              {o.estimatedCost != null && <div className="flex justify-between"><dt className="text-stone">Costo estimado (cotización)</dt><dd className="num">{money(o.estimatedCost)}</dd></div>}
              {o.estimatedProfit != null && <div className="flex justify-between"><dt className="text-stone">Utilidad bruta estimada</dt><dd className="num">{money(o.estimatedProfit)}</dd></div>}
              <p className="pt-2 text-xs text-stone">Los importes provienen de la cotización aceptada y no se editan.</p>
            </dl></Card>
          </div>
        ) },
        { value: "productos", label: "Productos", content: (
          <Card><ul className="divide-y divide-line">{o.items.map((i) => (
            <li key={i.id} className="grid gap-4 p-5 sm:grid-cols-[80px_minmax(0,1fr)_auto]">
              <Thumb url={i.imageUrl} alt={i.baseCode} className="h-16 w-20" />
              <div><p className="font-medium"><span className="num">{i.baseCode}</span> <span className="text-xs font-normal text-stone">{i.categoryName}</span></p>
                {i.description && <p className="text-xs text-stone">{i.description}</p>}
                {(i.custom?.requestedDimensionsText ?? i.dimensionsText) && <p className="text-xs text-stone">Medidas: {i.custom?.requestedDimensionsText ?? i.dimensionsText}</p>}
                {i.customDimensions && <p className="inline-flex items-center gap-1 text-xs text-taupe"><Ruler className="h-3.5 w-3.5" />Medida especial{i.custom?.originalDimensionsText && ` · original ${i.custom.originalDimensionsText}`}</p>}
                <ItemComponents components={i.components} optionsText={i.optionsText} />
                {i.materialsText && <p className="text-xs text-stone">Materiales: {i.materialsText}</p>}
                {i.manufacturingTimeText && <p className="text-xs text-stone">Fabricación: {i.manufacturingTimeText}</p>}</div>
              <div className="text-right text-sm"><p className="num">{i.quantity} × {money(i.unitPrice)}</p><p className="num font-semibold">{money(i.netAmount)}</p></div>
            </li>
          ))}</ul></Card>
        ) },
        { value: "cliente", label: "Cliente", content: (
          <Card><dl className="grid gap-4 p-5 sm:grid-cols-3">
            <KeyValue label="Cliente" value={<Link href={`/clientes/${o.customerId}`} className="text-coffee hover:underline">{o.customerName}</Link>} />
            <KeyValue label="WhatsApp" value={o.customerWhatsapp} /><KeyValue label="Correo" value={o.customerEmail} />
          </dl></Card>
        ) },
        { value: "proveedores", label: "Proveedores", content: (
          <Card actions={canManage && active && (can("SUPPLIER_PAYMENTS_VIEW") || can("COSTS_VIEW")) && <Button size="sm" onClick={() => setAssign({ open: true })}><Plus className="h-4 w-4" />Asignar proveedor</Button>} title="Proveedores del pedido">
            {!o.suppliers.length ? <p className="p-5 text-sm text-stone">Aún no hay proveedores asignados.</p> : (
              <ul className="divide-y divide-line">{o.suppliers.map((a) => (
                <li key={a.id} className="flex flex-wrap items-start justify-between gap-4 p-5">
                  <div><p className="font-medium"><Link href={`/proveedores/${a.supplierId}`} className="hover:underline">{a.supplierName}</Link></p><p className="text-sm text-stone">{a.description}</p>
                    <p className="mt-1 text-xs text-stone">Entrega: {date(a.estimatedDelivery)}{a.conditions && ` · ${a.conditions}`}</p></div>
                  <div className="flex items-start gap-4 text-sm">
                    {a.agreedCost != null && <div className="text-right"><p className="num">Acordado {money(a.agreedCost)}</p><p className="num text-stone">Pagado {money(a.totalPaid)}</p><p className="num font-semibold">Saldo {money(a.balance)}</p>
                      {a.advancePending != null && a.advancePending > 0 && <p className="text-xs text-warning">Anticipo pendiente {money(a.advancePending)}</p>}</div>}
                    <StatusBadge label={assignmentStatus[a.status].label} tone={assignmentStatus[a.status].tone} />
                    {canManage && active && a.agreedCost != null && <Button size="sm" variant="ghost" onClick={() => setAssign({ open: true, a })}>Editar</Button>}
                  </div>
                </li>
              ))}</ul>
            )}
          </Card>
        ) },
        { value: "cobros", label: "Pagos del cliente", hidden: !can("CUSTOMER_PAYMENTS_VIEW"), content: <Card>{cp.data ? <PaymentHistory payments={cp.data} canVoid={can("PAYMENTS_VOID")} onVoid={setVoiding} /> : <LoadingSkeleton rows={3} />}</Card> },
        { value: "pagos", label: "Pagos a proveedores", hidden: !can("SUPPLIER_PAYMENTS_VIEW"), content: <Card>{sp.data ? <PaymentHistory payments={sp.data} canVoid={can("PAYMENTS_VOID")} onVoid={setVoiding} /> : <LoadingSkeleton rows={3} />}</Card> },
        { value: "historial", label: "Historial", content: (
          <Card><ul className="divide-y divide-line">{o.history.map((h, i) => (
            <li key={i} className="flex flex-col gap-1 px-5 py-3 text-sm sm:flex-row sm:gap-4"><span className="w-44 shrink-0 text-xs text-stone">{dateTime(h.at)}</span><span className="flex-1">{h.description}</span><span className="text-xs text-stone">{h.userEmail}</span></li>
          ))}</ul></Card>
        ) },
      ]} />

      <Drawer open={!!payDrawer} onOpenChange={(v) => !v && setPayDrawer(null)} title={payDrawer === "customer" ? "Registrar abono del cliente" : "Registrar pago a proveedor"} description={o.folio}>
        {payDrawer && <PaymentForm orderId={o.id} type={payDrawer} balance={o.balance}
          assignments={o.suppliers.filter((a) => a.status !== "CANCELLED").map((a) => ({ id: a.id, label: a.supplierName, balance: a.balance }))}
          onCancel={() => setPayDrawer(null)} onSaved={(p) => { invalidate(); setPayDrawer(null); toast.success("Movimiento registrado", { description: `${p.folio} · ${money(p.amount)}` }); }} />}
      </Drawer>
      <PdfOptionsDialog open={pdfOpen} onOpenChange={setPdfOpen} kind="orders" id={o.id} folio={o.folio} options={o.pdfOptions ?? {}}
        onSaved={(opts) => qc.setQueryData(["order", o.id], { ...o, pdfOptions: opts })} />
      <Modal open={assign.open} onOpenChange={(v) => !v && setAssign({ open: false })} title={assign.a ? "Editar asignación" : "Asignar proveedor"} size="lg">
        {assign.open && <AssignmentForm order={o} assignment={assign.a} onDone={() => setAssign({ open: false })} />}
      </Modal>
      <Modal open={editing} onOpenChange={setEditing} title="Datos de entrega" footer={<><Button variant="outline" onClick={() => setEditing(false)}>Cancelar</Button><Button loading={update.isPending} onClick={() => update.mutate()}>Guardar</Button></>}>
        <div className="grid gap-4">
          <Field label="Fecha estimada de entrega"><Input type="date" value={delivery.estimatedDelivery} onChange={(e) => setDelivery({ ...delivery, estimatedDelivery: e.target.value })} /></Field>
          <Field label="Dirección de entrega"><Input value={delivery.deliveryAddress} onChange={(e) => setDelivery({ ...delivery, deliveryAddress: e.target.value })} /></Field>
          <Field label="Observaciones"><Textarea rows={3} value={delivery.notes} onChange={(e) => setDelivery({ ...delivery, notes: e.target.value })} /></Field>
        </div>
      </Modal>
      <ConfirmDialog open={!!voiding} onOpenChange={(v) => !v && setVoiding(null)} title={`Anular movimiento ${voiding?.folio ?? ""}`} danger confirmLabel="Anular" requireReason reasonLabel="Motivo de la anulación"
        description={voiding ? `Se anulará ${money(voiding.amount)}. El movimiento se conserva marcado como anulado y el saldo se recalcula.` : ""} loading={voidPay.isPending} onConfirm={(reason) => voiding && voidPay.mutate({ p: voiding, reason: reason! })} />
      <ConfirmDialog open={!!nextStatus} onOpenChange={(v) => !v && setNextStatus(null)} title={nextStatus === "CANCELLED" ? "Cancelar pedido" : `Pasar a «${nextStatus ? orderStatus[nextStatus].label : ""}»`}
        danger={nextStatus === "CANCELLED"} requireReason={nextStatus === "CANCELLED"} confirmLabel="Confirmar" loading={status.isPending}
        description={nextStatus === "CANCELLED" ? "Los pagos registrados se conservan; revisa el saldo con el cliente." : "El cambio queda registrado en el historial."}
        onConfirm={(reason) => nextStatus && status.mutate({ s: nextStatus, reason })} />
    </>
  );
}
