"use client";

import * as React from "react";
import { use } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Power } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { money, number } from "@/lib/format";
import { itemScaling } from "@/lib/labels";
import type { Page, Payable, Payment, Supplier, SupplierMaterial, SupplierProduct, SupplierProductCost } from "@/types/api";
import { PageHeader } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, ErrorState, KeyValue, LoadingSkeleton, StatusBadge } from "@/components/ui/feedback";
import { Modal } from "@/components/ui/overlay";
import { Tabs } from "@/components/ui/tabs";
import { SupplierForm } from "@/components/commercial/supplier-form";
import { OrdersMiniList, PayablesTable, PaymentHistory } from "@/components/commercial/lists";
import { useSession } from "@/providers/session";

export default function SupplierDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const qc = useQueryClient();
  const { can } = useSession();
  const q = useQuery({ queryKey: ["supplier", Number(id)], queryFn: () => api<Supplier>(`/suppliers/${id}`) });
  const products = useQuery({ queryKey: ["supplier", Number(id), "products"], enabled: can("SUPPLIERS_MANAGE", "PRODUCTS_VIEW"), queryFn: () => api<SupplierProduct[]>(`/suppliers/${id}/products`) });
  const materials = useQuery({ queryKey: ["supplier", Number(id), "materials"], enabled: can("SUPPLIERS_MANAGE", "MATERIALS_MANAGE"), queryFn: () => api<SupplierMaterial[]>(`/suppliers/${id}/materials`) });
  const budgets = useQuery({ queryKey: ["supplier", Number(id), "product-costs"], enabled: can("COSTS_VIEW"), queryFn: () => api<SupplierProductCost[]>(`/suppliers/${id}/product-costs`) });
  const payments = useQuery({ queryKey: ["supplier", Number(id), "payments"], enabled: can("SUPPLIER_PAYMENTS_VIEW"), queryFn: () => api<Page<Payment>>(`/suppliers/${id}/payments`, { query: { size: 100 } }) });
  const balance = useQuery({ queryKey: ["supplier", Number(id), "balance"], enabled: can("SUPPLIER_PAYMENTS_VIEW"), queryFn: () => api<Payable[]>(`/suppliers/${id}/balance`) });
  const [editing, setEditing] = React.useState(false);
  const status = useMutation({ mutationFn: (active: boolean) => api<Supplier>(`/suppliers/${id}/status`, { method: "PATCH", body: { active } }),
    onSuccess: (s) => { qc.setQueryData(["supplier", s.id], s); qc.invalidateQueries({ queryKey: ["suppliers"] }); toast.success(s.active ? "Proveedor reactivado" : "Proveedor desactivado"); } });
  if (q.error) return <ErrorState message={(q.error as Error).message} onRetry={() => q.refetch()} />;
  if (!q.data) return <LoadingSkeleton />;
  const s = q.data;
  return (
    <>
      <PageHeader eyebrow="Proveedor" title={s.tradeName} description={s.specialties}
        actions={can("SUPPLIERS_MANAGE") && <>
          {!s.active && <StatusBadge label="Inactivo" className="self-center" />}
          <Button variant="outline" onClick={() => setEditing(true)}><Pencil className="h-4 w-4" />Editar</Button>
          <Button variant="outline" onClick={() => status.mutate(!s.active)}><Power className="h-4 w-4" />{s.active ? "Desactivar" : "Reactivar"}</Button>
        </>} />
      <Tabs tabs={[
        { value: "general", label: "Información general", content: (
          <Card><dl className="grid gap-5 p-5 sm:grid-cols-2 lg:grid-cols-3">
            <KeyValue label="Razón social" value={s.legalName} /><KeyValue label="Contacto" value={s.contactName} /><KeyValue label="Teléfono" value={s.phone} />
            <KeyValue label="Correo" value={s.email} /><KeyValue label="Dirección" value={s.address} /><KeyValue label="Tiempo de entrega" value={s.leadTimeDays != null ? `${s.leadTimeDays} días` : "—"} />
            <KeyValue label="Condiciones de pago" value={s.paymentTerms} /><KeyValue className="sm:col-span-2" label="Observaciones" value={s.notes} />
          </dl></Card>
        ) },
        { value: "productos", label: "Productos", content: <Card>{!products.data?.length ? <EmptyState title="Sin productos asociados" description="Asócialos desde el detalle de cada producto." /> : (
          <ul className="divide-y divide-line">{products.data.map((p) => <li key={p.productId} className="flex justify-between px-5 py-3 text-sm"><Link className="hover:underline" href={`/productos/${p.productId}`}><span className="num font-medium">{p.baseCode}</span> {p.name}</Link><span className="num text-stone">{p.cost != null ? money(p.cost) : ""}</span></li>)}</ul>
        )}</Card> },
        { value: "presupuestos", label: `Presupuestos en productos${budgets.data ? ` (${budgets.data.length})` : ""}`, hidden: !can("COSTS_VIEW"), content: <Card>
          {!budgets.data ? <LoadingSkeleton rows={3} /> : budgets.data.length === 0
            ? <EmptyState title="Sin presupuestos" description="Cuando un producto registre un presupuesto de este proveedor aparecerá aquí." /> : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-ivory text-left text-xs text-stone"><tr><th className="px-4 py-2">Producto</th><th className="px-4 py-2">Concepto</th><th className="px-4 py-2 text-right">Importe</th>
                  <th className="px-4 py-2 text-right">Cant.</th><th className="px-4 py-2 text-right">Total</th><th className="px-4 py-2">Con otra medida</th><th className="px-4 py-2">Presupuesto</th><th className="px-4 py-2">Estado</th></tr></thead>
                <tbody className="divide-y divide-line">
                  {budgets.data.map((b) => (
                    <tr key={b.costItemId} className={b.active ? undefined : "opacity-50"}>
                      <td className="px-4 py-2"><Link className="hover:underline" href={`/productos/${b.productId}`}><span className="num font-medium">{b.baseCode}</span></Link>
                        <span className="block text-xs text-stone">{[b.categoryName, b.dimensionsText].filter(Boolean).join(" · ")}</span></td>
                      <td className="px-4 py-2">{b.concept}</td>
                      <td className="num px-4 py-2 text-right">{b.amount != null ? money(b.amount) : <span className="text-warning">Pendiente</span>}</td>
                      <td className="num px-4 py-2 text-right">{number(b.quantity)}</td>
                      <td className="num px-4 py-2 text-right">{b.total != null ? money(b.total) : "—"}</td>
                      <td className="px-4 py-2 text-xs text-stone">{itemScaling[b.scaling]}</td>
                      <td className="px-4 py-2 text-xs text-stone">{[b.budgetDate, b.budgetReference].filter(Boolean).join(" · ") || "—"}</td>
                      <td className="px-4 py-2">{b.validationStatus === "FILE_PENDING_VALIDATION" ? <StatusBadge label="Por validar" tone="warning" /> : <StatusBadge label="Confirmado" tone="success" />}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="px-4 py-3 text-xs text-stone">Presupuestos de referencia para el costo de cada producto: no son órdenes de trabajo ni pagos.</p>
            </div>
          )}
        </Card> },
        { value: "materiales", label: "Materiales", content: <Card>{!materials.data?.length ? <EmptyState title="Sin materiales asociados" /> : (
          <ul className="divide-y divide-line">{materials.data.map((m) => <li key={m.materialId} className="flex justify-between px-5 py-3 text-sm"><span><span className="num font-medium">{m.code}</span> {m.name} <span className="text-stone">· {m.typeName}</span></span>{m.primary && <StatusBadge label="Proveedor principal" tone="accent" />}</li>)}</ul>
        )}</Card> },
        { value: "pedidos", label: "Pedidos", hidden: !can("ORDERS_VIEW"), content: <Card><OrdersMiniList path={`/suppliers/${id}/orders`} /></Card> },
        { value: "pagos", label: "Pagos realizados", hidden: !can("SUPPLIER_PAYMENTS_VIEW"), content: <Card>{payments.data ? <PaymentHistory payments={payments.data.content} /> : <LoadingSkeleton rows={3} />}</Card> },
        { value: "saldos", label: "Saldos pendientes", hidden: !can("SUPPLIER_PAYMENTS_VIEW"), content: <Card>{balance.data ? <PayablesTable rows={balance.data} /> : <LoadingSkeleton rows={3} />}</Card> },
      ]} />
      <Modal open={editing} onOpenChange={setEditing} title="Editar proveedor" size="lg">
        <SupplierForm supplier={s} onCancel={() => setEditing(false)} onSaved={() => { setEditing(false); toast.success("Proveedor actualizado"); }} />
      </Modal>
    </>
  );
}
