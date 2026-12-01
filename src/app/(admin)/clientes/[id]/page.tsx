"use client";

import * as React from "react";
import { use } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FilePlus2, Pencil, Power } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { dateTime } from "@/lib/format";
import type { Customer, Page, Payment, Receivable } from "@/types/api";
import { PageHeader } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Card, ErrorState, KeyValue, LoadingSkeleton, StatusBadge } from "@/components/ui/feedback";
import { ConfirmDialog, Modal } from "@/components/ui/overlay";
import { Tabs } from "@/components/ui/tabs";
import { CustomerForm } from "@/components/commercial/customer-selector";
import { OrdersMiniList, PaymentHistory, QuotationsMiniList, ReceivablesTable } from "@/components/commercial/lists";
import { useSession } from "@/providers/session";

export default function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const qc = useQueryClient();
  const { can } = useSession();
  const q = useQuery({ queryKey: ["customer", Number(id)], queryFn: () => api<Customer>(`/customers/${id}`) });
  const payments = useQuery({ queryKey: ["customer", Number(id), "payments"], enabled: can("CUSTOMER_PAYMENTS_VIEW"), queryFn: () => api<Page<Payment>>(`/customers/${id}/payments`, { query: { size: 100 } }) });
  const balance = useQuery({ queryKey: ["customer", Number(id), "balance"], enabled: can("CUSTOMER_PAYMENTS_VIEW"), queryFn: () => api<Receivable[]>(`/customers/${id}/balance`) });
  const [editing, setEditing] = React.useState(false);
  const [confirm, setConfirm] = React.useState(false);
  const status = useMutation({
    mutationFn: (active: boolean) => api<Customer>(`/customers/${id}/status`, { method: "PATCH", body: { active } }),
    onSuccess: (c) => { qc.setQueryData(["customer", c.id], c); qc.invalidateQueries({ queryKey: ["customers"] }); setConfirm(false); toast.success(c.active ? "Cliente reactivado" : "Cliente desactivado"); },
  });
  if (q.error) return <ErrorState message={(q.error as Error).message} onRetry={() => q.refetch()} />;
  if (!q.data) return <LoadingSkeleton />;
  const c = q.data;
  return (
    <>
      <PageHeader eyebrow="Cliente" title={c.displayName} description={[c.phone, c.email].filter(Boolean).join(" · ")}
        actions={<>
          {!c.active && <StatusBadge label="Inactivo" className="self-center" />}
          {can("QUOTATIONS_CREATE") && c.active && <Button onClick={() => router.push("/cotizaciones/nueva")}><FilePlus2 className="h-4 w-4" />Crear cotización</Button>}
          <Button variant="outline" onClick={() => setEditing(true)}><Pencil className="h-4 w-4" />Editar</Button>
          <Button variant="outline" onClick={() => (c.active ? setConfirm(true) : status.mutate(true))}><Power className="h-4 w-4" />{c.active ? "Desactivar" : "Reactivar"}</Button>
        </>} />
      <Tabs tabs={[
        { value: "general", label: "Información general", content: (
          <Card><dl className="grid gap-5 p-5 sm:grid-cols-2 lg:grid-cols-3">
            <KeyValue label="Nombre" value={`${c.firstName} ${c.lastName ?? ""}`} /><KeyValue label="Nombre comercial" value={c.tradeName} /><KeyValue label="Razón social" value={c.legalName} />
            <KeyValue label="Teléfono" value={c.phone} /><KeyValue label="WhatsApp" value={c.whatsapp} /><KeyValue label="Correo" value={c.email} />
            <KeyValue label="Dirección" value={[c.address, c.city, c.state, c.postalCode].filter(Boolean).join(", ")} /><KeyValue label="RFC (informativo)" value={c.rfc} />
            <KeyValue label="Registro" value={dateTime(c.createdAt)} />
          </dl></Card>
        ) },
        { value: "cotizaciones", label: "Cotizaciones", hidden: !can("QUOTATIONS_VIEW"), content: <Card><QuotationsMiniList path={`/customers/${id}/quotations`} /></Card> },
        { value: "pedidos", label: "Pedidos", hidden: !can("ORDERS_VIEW"), content: <Card><OrdersMiniList path={`/customers/${id}/orders`} /></Card> },
        { value: "pagos", label: "Pagos", hidden: !can("CUSTOMER_PAYMENTS_VIEW"), content: <Card>{payments.data ? <PaymentHistory payments={payments.data.content} /> : <LoadingSkeleton rows={3} />}</Card> },
        { value: "saldos", label: "Saldos pendientes", hidden: !can("CUSTOMER_PAYMENTS_VIEW"), content: <Card>{balance.data ? <ReceivablesTable rows={balance.data} /> : <LoadingSkeleton rows={3} />}</Card> },
        { value: "notas", label: "Observaciones", content: <Card><p className="whitespace-pre-wrap p-5 text-sm">{c.notes ?? "Sin observaciones."}</p></Card> },
      ]} />
      <Modal open={editing} onOpenChange={setEditing} title="Editar cliente" size="lg">
        <CustomerForm customerId={c.id} initial={{ firstName: c.firstName, lastName: c.lastName ?? "", tradeName: c.tradeName ?? "", legalName: c.legalName ?? "", phone: c.phone ?? "", whatsapp: c.whatsapp ?? "", email: c.email ?? "", address: c.address ?? "", city: c.city ?? "", state: c.state ?? "", postalCode: c.postalCode ?? "", rfc: c.rfc ?? "", taxRegime: c.taxRegime ?? "", taxNotes: c.taxNotes ?? "", notes: c.notes ?? "" }}
          onCancel={() => setEditing(false)} onSaved={() => { setEditing(false); toast.success("Cliente actualizado"); }} />
      </Modal>
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Desactivar cliente" danger confirmLabel="Desactivar" loading={status.isPending}
        description="Su historial se conserva; no podrá usarse en nuevas cotizaciones." onConfirm={() => status.mutate(false)} />
    </>
  );
}
