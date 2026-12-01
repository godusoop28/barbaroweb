"use client";

import * as React from "react";
import { use } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Power } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { money } from "@/lib/format";
import type { Page, Payable, Payment, Supplier, SupplierMaterial, SupplierProduct } from "@/types/api";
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
