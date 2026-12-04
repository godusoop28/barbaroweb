"use client";

import * as React from "react";
import { use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Copy, FileDown, FileStack, MoreHorizontal, Pencil, RefreshCw, Ruler, Send, ShoppingBag, XCircle } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { date, dateTime, money, percent } from "@/lib/format";
import { quotationStatus } from "@/lib/labels";
import type { ConvertResult, QuotationDetail } from "@/types/api";
import { PageHeader } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Alert, Card, ErrorState, KeyValue, LoadingSkeleton, StatusBadge } from "@/components/ui/feedback";
import { ConfirmDialog, Menu, Modal } from "@/components/ui/overlay";
import { ItemComponents } from "@/components/commercial/item-components";
import { Thumb } from "@/components/catalog/media";
import { QuotationEditor } from "@/components/commercial/quotation-editor";
import { PdfOptionsDialog } from "@/components/commercial/pdf-options";

type Pending = { action: "ISSUE" | "SENT" | "ACCEPTED" | "REJECTED" | "CANCELLED" | "CONVERT" | "REVISION" | "REFRESH" } | null;

export default function QuotationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["quotation", Number(id)], queryFn: () => api<QuotationDetail>(`/quotations/${id}`) });
  const [editing, setEditing] = React.useState(false);
  const [pending, setPending] = React.useState<Pending>(null);
  const [pdfOpen, setPdfOpen] = React.useState(false);
  const [changes, setChanges] = React.useState<{ baseCode: string; previousUnitPrice: number; newUnitPrice: number; message: string }[] | null>(null);

  const refreshAll = (d?: QuotationDetail) => {
    if (d) qc.setQueryData(["quotation", d.id], d);
    qc.invalidateQueries({ queryKey: ["quotations"] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
  };
  const act = useMutation({
    mutationFn: async ({ action, reason }: { action: NonNullable<Pending>["action"]; reason?: string }) => {
      switch (action) {
        case "ISSUE": return api<QuotationDetail>(`/quotations/${id}/issue`, { method: "POST" });
        case "REVISION": return api<QuotationDetail>(`/quotations/${id}/revision`, { method: "POST" });
        case "CONVERT": return api<ConvertResult>(`/quotations/${id}/convert-to-order`, { method: "POST" });
        case "REFRESH": return api<{ changes: typeof changes; quotation: QuotationDetail }>(`/quotations/${id}/refresh-prices`, { method: "POST" });
        default: return api<QuotationDetail>(`/quotations/${id}/status`, { method: "POST", body: { status: action, reason } });
      }
    },
    onSuccess: (res, { action }) => {
      setPending(null);
      if (action === "CONVERT") {
        const r = res as ConvertResult;
        refreshAll();
        qc.invalidateQueries({ queryKey: ["quotation", Number(id)] });
        qc.invalidateQueries({ queryKey: ["orders"] });
        if (r.alreadyConverted) toast.info("Esta cotización ya tenía pedido", { description: `Folio ` });
        else toast.success("Pedido creado", { description: `Folio ` });
        router.push(`/pedidos/${r.orderId}`);
      } else if (action === "REVISION") {
        const d = res as QuotationDetail;
        refreshAll(d);
        toast.success("Revisión creada", { description: d.folio });
        router.push(`/cotizaciones/${d.id}`);
      } else if (action === "REFRESH") {
        const r = res as { changes: NonNullable<typeof changes>; quotation: QuotationDetail };
        refreshAll(r.quotation);
        setChanges(r.changes);
      } else {
        refreshAll(res as QuotationDetail);
        toast.success({ ISSUE: "Cotización emitida", SENT: "Marcada como enviada", ACCEPTED: "Cotización aceptada", REJECTED: "Marcada como rechazada", CANCELLED: "Cotización cancelada" }[action as string] ?? "Listo");
      }
    },
  });
  const duplicate = useMutation({
    mutationFn: () => api<QuotationDetail>(`/quotations/${id}/duplicate`, { method: "POST" }),
    onSuccess: (d) => { refreshAll(d); toast.success("Cotización duplicada", { description: d.folio }); router.push(`/cotizaciones/${d.id}`); },
  });

  if (q.error) return <ErrorState message={(q.error as Error).message} onRetry={() => q.refetch()} />;
  if (!q.data) return <LoadingSkeleton rows={10} />;
  const d = q.data;
  const can = (a: string) => d.allowedActions.includes(a);
  const st = quotationStatus[d.status];

  if (editing) {
    return (
      <>
        <PageHeader eyebrow="Editar borrador" title={d.folio} actions={<Button variant="outline" onClick={() => setEditing(false)}>Volver al detalle</Button>} />
        <QuotationEditor quotation={d} />
      </>
    );
  }

  const confirmCopy: Record<string, { title: string; description: string; label: string; danger?: boolean; reason?: boolean }> = {
    ISSUE: { title: "Emitir cotización", description: "Se congelan precios y condiciones comerciales. Después sólo podrá cambiarse mediante una revisión.", label: "Emitir" },
    SENT: { title: "Marcar como enviada", description: "Registra que la cotización se entregó al cliente.", label: "Marcar enviada" },
    ACCEPTED: { title: "Marcar como aceptada", description: "El cliente aceptó la cotización. Después podrás convertirla en pedido.", label: "Aceptar" },
    REJECTED: { title: "Marcar como rechazada", description: "Opcionalmente escribe el motivo.", label: "Rechazar", danger: true },
    CANCELLED: { title: "Cancelar cotización", description: "La cotización dejará de estar vigente.", label: "Cancelar cotización", danger: true, reason: true },
    CONVERT: { title: "Convertir en pedido", description: `Se creará un pedido por ${money(d.total)} con anticipo requerido de ${money(d.advanceRequired)}.${d.status === "DRAFT" ? " La cotización se emitirá y marcará como aceptada automáticamente." : ""} Sólo puede hacerse una vez.`, label: "Crear pedido" },
    REVISION: { title: "Crear revisión", description: "Se creará un borrador nuevo (folio con sufijo -R) con las mismas partidas. Al emitirlo, sustituirá a esta versión.", label: "Crear revisión" },
    REFRESH: { title: "Actualizar precios", description: "Se recalcularán todas las partidas con los precios y reglas vigentes. Verás los cambios antes de emitir.", label: "Actualizar precios" },
  };
  const c = pending ? confirmCopy[pending.action] : null;

  return (
    <>
      <PageHeader eyebrow={`Cotización${d.revisionNumber ? ` · revisión ${d.revisionNumber}` : ""}`} title={d.folio}
        description={`${d.customer.name} · ${date(d.quoteDate)} · vigente hasta ${date(d.validUntil)}`}
        actions={<>
          <StatusBadge label={st.label} tone={st.tone} className="self-center" />
          {can("EDIT") && <Button variant="outline" onClick={() => setEditing(true)}><Pencil className="h-4 w-4" />Editar</Button>}
          {can("ISSUE") && <Button onClick={() => setPending({ action: "ISSUE" })}><Send className="h-4 w-4" />Emitir</Button>}
          {can("MARK_SENT") && <Button variant="outline" onClick={() => setPending({ action: "SENT" })}><Send className="h-4 w-4" />Marcar enviada</Button>}
          {can("ACCEPT") && <Button onClick={() => setPending({ action: "ACCEPTED" })}><CheckCircle2 className="h-4 w-4" />Aceptada</Button>}
          {d.orderId ? (
            <Link href={`/pedidos/${d.orderId}`}><Button><ShoppingBag className="h-4 w-4" />VER PEDIDO</Button></Link>
          ) : can("CONVERT") && <Button onClick={() => setPending({ action: "CONVERT" })}><ShoppingBag className="h-4 w-4" />CONVERTIR EN PEDIDO</Button>}
          <Button variant="outline" onClick={() => setPdfOpen(true)}><FileDown className="h-4 w-4" />PDF</Button>
          <Menu trigger={<Button variant="outline" size="icon" aria-label="Más acciones"><MoreHorizontal className="h-4 w-4" /></Button>} items={[
            ...(can("REFRESH_PRICES") ? [{ label: "Actualizar precios", icon: <RefreshCw className="h-4 w-4" />, onSelect: () => setPending({ action: "REFRESH" }) }] : []),
            ...(can("REVISION") ? [{ label: "Crear revisión", icon: <FileStack className="h-4 w-4" />, onSelect: () => setPending({ action: "REVISION" }) }] : []),
            ...(can("DUPLICATE") ? [{ label: "Duplicar", icon: <Copy className="h-4 w-4" />, onSelect: () => duplicate.mutate() }] : []),
            ...(can("REJECT") ? [{ label: "Marcar rechazada", icon: <XCircle className="h-4 w-4" />, onSelect: () => setPending({ action: "REJECTED" }) }] : []),
            ...(can("CANCEL") ? ["separator" as const, { label: "Cancelar cotización", icon: <XCircle className="h-4 w-4" />, onSelect: () => setPending({ action: "CANCELLED" }), danger: true }] : []),
          ]} />
        </>} />

      {d.statusReason && <Alert tone={d.status === "CANCELLED" || d.status === "REJECTED" ? "neutral" : "info"} className="mb-4">{d.statusReason}</Alert>}
      {d.orderId && <Alert tone="success" className="mb-4">Convertida en el pedido <Link className="font-medium underline" href={`/pedidos/${d.orderId}`}>{d.orderFolio}</Link>.</Alert>}
      {d.status === "DRAFT" && <Alert tone="info" className="mb-4">Borrador: revisa la vista previa y emítela cuando esté lista. Los precios del borrador no cambian solos; usa «Actualizar precios» si modificaste reglas o materiales.</Alert>}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          <Card title="Partidas">
            <ul className="divide-y divide-line">
              {d.items.map((i, idx) => (
                <li key={i.id} className="grid gap-4 p-5 sm:grid-cols-[88px_minmax(0,1fr)_auto]">
                  <Thumb url={i.imageUrl} alt={i.baseCode} className="h-20 w-[88px]" />
                  <div className="min-w-0">
                    <p className="font-medium"><span className="num">{idx + 1}. {i.baseCode}</span> <span className="text-xs font-normal text-stone">· {i.categoryName}</span></p>
                    {i.description && <p className="mt-1 text-[13px] text-stone">{i.description}</p>}
                    {(i.custom?.requestedDimensionsText ?? i.dimensionsText) && <p className="text-xs text-stone">Medidas: {i.custom?.requestedDimensionsText ?? i.dimensionsText}</p>}
                    {i.customDimensions && i.custom && <p className="mt-1 inline-flex items-center gap-1 text-xs text-taupe"><Ruler className="h-3.5 w-3.5" />Medida especial · original {i.custom.originalDimensionsText}</p>}
                    <ItemComponents components={i.components} optionsText={i.optionsText} />
                    {i.manualPrice && <p className="text-xs text-warning">Precio manual</p>}
                    {i.materialsText && <p className="text-xs text-stone">Materiales: {i.materialsText}</p>}
                    {i.manufacturingTimeText && <p className="text-xs text-stone">Fabricación: {i.manufacturingTimeText}</p>}
                    {i.custom?.adjustedCost != null && <p className="text-xs text-taupe">Costo de referencia {money(i.custom.referenceCost)} → ajustado {money(i.custom.adjustedCost)} (factor {i.custom.factor})</p>}
                    {i.pricingSteps && i.unitCost != null && (
                      <details className="mt-2 text-xs">
                        <summary className="cursor-pointer text-taupe">Costo interno: {money(i.unitCost)} por pieza</summary>
                        <ul className="mt-1 space-y-0.5 text-stone">{i.pricingSteps.filter((s) => s.kind === "COST").map((s, j) => <li key={j}>{s.label}{s.detail ? ` (${s.detail})` : ""}: {money(s.amount)}</li>)}</ul>
                      </details>
                    )}
                  </div>
                  <div className="text-right text-sm">
                    <p className="num">{i.quantity} × {money(i.unitPrice)}</p>
                    {i.discountAmount > 0 && <p className="num text-xs text-taupe">Descuento −{money(i.discountAmount)}</p>}
                    <p className="num mt-1 font-semibold">{money(i.netAmount)}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
          {d.terms.length > 0 && (
            <Card title="Condiciones de venta" description={d.status === "DRAFT" ? "Condiciones vigentes; se congelan al emitir." : "Condiciones con las que se emitió."}>
              <ol className="list-decimal space-y-2 py-5 pl-10 pr-5 text-sm">{d.terms.map((t, i) => <li key={i}><b>{t.title}.</b> <span className="text-stone">{t.body}</span></li>)}</ol>
            </Card>
          )}
        </div>
        <div className="space-y-5">
          <Card title="Totales">
            <dl className="space-y-2 p-5 text-sm">
              <Row label="Subtotal de productos" value={money(d.productsSubtotal)} />
              {d.lineDiscountsTotal > 0 && <Row label="Descuentos por partida" value={`−${money(d.lineDiscountsTotal)}`} />}
              {d.generalDiscountAmount > 0 && <Row label={`Descuento general${d.generalDiscountType === "PERCENT" ? ` (${percent(d.generalDiscountValue)})` : ""}`} value={`−${money(d.generalDiscountAmount)}`} />}
              {d.freightAmount > 0 && <Row label="Flete" value={money(d.freightAmount)} />}
              {d.packagingAmount > 0 && <Row label="Emplaye" value={money(d.packagingAmount)} />}
              <Row label="Base de IVA" value={money(d.taxBase)} muted />
              {d.applyTax ? <Row label={`IVA ${percent(d.taxRate)}`} value={money(d.taxAmount)} /> : <Row label="IVA" value="Sin IVA" muted />}
              <div className="flex justify-between border-t border-line pt-2 text-lg font-semibold text-coffee"><dt>Total</dt><dd className="num">{money(d.total)}</dd></div>
              <Row label={`Anticipo requerido (${percent(d.advancePercent)})`} value={money(d.advanceRequired)} />
              <Row label="Saldo posterior" value={money(d.balanceAfterAdvance)} />
              {d.totalCost != null && <div className="mt-3 rounded-lg bg-ivory p-3 text-xs"><Row label="Costo total estimado" value={money(d.totalCost)} />{d.estimatedProfit != null && <Row label="Utilidad bruta estimada" value={money(d.estimatedProfit)} />}</div>}
            </dl>
          </Card>
          <Card title="Datos">
            <dl className="grid gap-3 p-5">
              <KeyValue label="Cliente" value={<Link href={`/clientes/${d.customer.id}`} className="text-coffee underline-offset-2 hover:underline">{d.customer.name}</Link>} />
              <KeyValue label="Contacto" value={[d.customer.whatsapp && `WhatsApp ${d.customer.whatsapp}`, d.customer.email].filter(Boolean).join(" · ") || "—"} />
              <KeyValue label="Entrega" value={d.deliveryAddress} />
              <KeyValue label="Responsable" value={d.responsibleName} />
              {d.issuedAt && <KeyValue label="Emitida" value={dateTime(d.issuedAt)} />}
              {d.sentAt && <KeyValue label="Enviada" value={dateTime(d.sentAt)} />}
              {d.acceptedAt && <KeyValue label="Aceptada" value={dateTime(d.acceptedAt)} />}
              {d.notes && <KeyValue label="Observaciones" value={d.notes} />}
            </dl>
          </Card>
          {d.revisions.length > 1 && (
            <Card title="Versiones">
              <ul className="divide-y divide-line">
                {d.revisions.map((r) => (
                  <li key={r.id} className="flex items-center justify-between px-5 py-2.5 text-sm">
                    {r.id === d.id ? <span className="num font-medium">{r.folio} (actual)</span> : <Link href={`/cotizaciones/${r.id}`} className="num text-coffee hover:underline">{r.folio}</Link>}
                    <StatusBadge label={quotationStatus[r.status].label} tone={quotationStatus[r.status].tone} />
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>

      {c && (
        <ConfirmDialog open={!!pending} onOpenChange={(v) => !v && setPending(null)} title={c.title} description={c.description} confirmLabel={c.label} danger={c.danger}
          requireReason={c.reason} loading={act.isPending} onConfirm={(reason) => act.mutate({ action: pending!.action, reason })} />
      )}
      <PdfOptionsDialog open={pdfOpen} onOpenChange={setPdfOpen} kind="quotations" id={d.id} folio={d.folio} options={d.pdfOptions ?? {}}
        onSaved={(o) => qc.setQueryData(["quotation", d.id], { ...d, pdfOptions: o })} />
      <Modal open={changes !== null} onOpenChange={(v) => !v && setChanges(null)} title="Resultado de la actualización" footer={<Button onClick={() => setChanges(null)}>Entendido</Button>}>
        {!changes?.length ? <p className="text-sm">Ningún precio cambió.</p> : (
          <ul className="space-y-2 text-sm">{changes.map((ch, i) => <li key={i} className="flex justify-between gap-3"><span className="num">{ch.baseCode}</span><span className="num">{money(ch.previousUnitPrice)} → <b>{money(ch.newUnitPrice)}</b></span></li>)}</ul>
        )}
      </Modal>
    </>
  );
}

function Row({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return <div className="flex justify-between gap-3"><dt className={muted ? "text-stone/80" : "text-stone"}>{label}</dt><dd className="num">{value}</dd></div>;
}
