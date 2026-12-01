"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api, download } from "@/lib/api";
import { date, money } from "@/lib/format";
import { financialStatus, orderStatus, paymentKind, paymentMethod, quotationStatus } from "@/lib/labels";
import type { OrderListItem, Page, Payable, Payment, QuotationListItem, Receivable } from "@/types/api";
import { EmptyState, LoadingSkeleton, StatusBadge } from "@/components/ui/feedback";
import { toast } from "sonner";

/** Listas compactas reutilizadas en detalle de cliente, proveedor y pedido. */
export function QuotationsMiniList({ path }: { path: string }) {
  const q = useQuery({ queryKey: ["mini", path], queryFn: () => api<Page<QuotationListItem>>(path, { query: { size: 50 } }) });
  if (!q.data) return <LoadingSkeleton rows={3} />;
  if (!q.data.content.length) return <EmptyState title="Sin cotizaciones" />;
  return (
    <ul className="divide-y divide-line">
      {q.data.content.map((x) => (
        <li key={x.id}><Link href={`/cotizaciones/${x.id}`} className="flex items-center justify-between gap-3 px-5 py-3 text-sm hover:bg-ivory">
          <span className="num font-medium">{x.folio}</span><span className="text-stone">{date(x.quoteDate)}</span>
          <span className="num">{money(x.total)}</span><StatusBadge label={quotationStatus[x.status].label} tone={quotationStatus[x.status].tone} />
        </Link></li>
      ))}
    </ul>
  );
}

export function OrdersMiniList({ path }: { path: string }) {
  const q = useQuery({ queryKey: ["mini", path], queryFn: () => api<Page<OrderListItem>>(path, { query: { size: 50 } }) });
  if (!q.data) return <LoadingSkeleton rows={3} />;
  if (!q.data.content.length) return <EmptyState title="Sin pedidos" />;
  return (
    <ul className="divide-y divide-line">
      {q.data.content.map((x) => (
        <li key={x.id}><Link href={`/pedidos/${x.id}`} className="grid grid-cols-2 items-center gap-2 px-5 py-3 text-sm hover:bg-ivory md:grid-cols-5">
          <span className="num font-medium">{x.folio}</span><span className="text-stone">{x.customerName}</span><span className="num">{money(x.total)}</span>
          <StatusBadge label={orderStatus[x.status].label} tone={orderStatus[x.status].tone} />
          <StatusBadge label={financialStatus[x.financialStatus].label} tone={financialStatus[x.financialStatus].tone} />
        </Link></li>
      ))}
    </ul>
  );
}

export function PaymentHistory({ payments, onVoid, canVoid }: { payments: Payment[]; onVoid?: (p: Payment) => void; canVoid?: boolean }) {
  if (!payments.length) return <EmptyState title="Sin movimientos" description="Aún no hay pagos registrados." />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-sm">
        <thead><tr className="border-b border-line text-left text-[11px] uppercase tracking-wider text-stone">
          <th className="px-4 py-2.5">Folio</th><th className="px-4 py-2.5">Fecha</th><th className="px-4 py-2.5">Concepto</th><th className="px-4 py-2.5">{payments[0].type === "SUPPLIER" ? "Proveedor" : "Pedido"}</th>
          <th className="px-4 py-2.5">Método</th><th className="px-4 py-2.5 text-right">Importe</th><th className="px-4 py-2.5">Estado</th><th className="px-4 py-2.5" />
        </tr></thead>
        <tbody>
          {payments.map((p) => (
            <tr key={p.id} className={`border-b border-line/70 ${p.status === "VOIDED" ? "text-stone line-through decoration-stone/40" : ""}`}>
              <td className="num px-4 py-2.5">{p.folio}</td>
              <td className="px-4 py-2.5">{date(p.paymentDate)}</td>
              <td className="px-4 py-2.5">{paymentKind[p.kind]}{p.reference && <span className="block text-xs text-stone no-underline">Ref. {p.reference}</span>}</td>
              <td className="px-4 py-2.5">{p.type === "SUPPLIER" ? p.partyName : <Link href={`/pedidos/${p.orderId}`} className="num text-coffee hover:underline">{p.orderFolio}</Link>}</td>
              <td className="px-4 py-2.5">{paymentMethod[p.method]}</td>
              <td className="num px-4 py-2.5 text-right font-medium">{money(p.amount)}</td>
              <td className="px-4 py-2.5 no-underline">
                {p.status === "VALID" ? <StatusBadge label="Válido" tone="success" /> : <span title={p.voidReason}><StatusBadge label="Anulado" tone="danger" /></span>}
                {p.status === "VOIDED" && <span className="mt-1 block max-w-[200px] text-xs text-stone">{p.voidReason}</span>}
              </td>
              <td className="px-4 py-2.5 text-right whitespace-nowrap">
                {p.attachment && <button className="mr-3 text-xs text-taupe hover:underline" onClick={() => download(`/files/${p.attachment!.id}/content`, p.attachment!.originalName, { download: true }).catch((e) => toast.error((e as Error).message))}>Comprobante</button>}
                {canVoid && p.status === "VALID" && onVoid && <button className="text-xs text-danger hover:underline" onClick={() => onVoid(p)}>Anular</button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ReceivablesTable({ rows }: { rows: Receivable[] }) {
  if (!rows.length) return <EmptyState title="Sin saldos por cobrar" />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[820px] text-sm">
        <thead><tr className="border-b border-line text-left text-[11px] uppercase tracking-wider text-stone">
          <th className="px-4 py-2.5">Pedido</th><th className="px-4 py-2.5">Cliente</th><th className="px-4 py-2.5 text-right">Total</th><th className="px-4 py-2.5 text-right">Anticipo req.</th>
          <th className="px-4 py-2.5 text-right">Cobrado</th><th className="px-4 py-2.5 text-right">Saldo</th><th className="px-4 py-2.5">Entrega</th><th className="px-4 py-2.5">Estado</th>
        </tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.orderId} className="border-b border-line/70 hover:bg-ivory/60">
              <td className="px-4 py-2.5"><Link href={`/pedidos/${r.orderId}`} className="num font-medium text-coffee hover:underline">{r.orderFolio}</Link></td>
              <td className="px-4 py-2.5">{r.customerName}</td>
              <td className="num px-4 py-2.5 text-right">{money(r.total)}</td>
              <td className="num px-4 py-2.5 text-right">{money(r.advanceRequired)}{r.advancePending > 0 && <span className="block text-xs text-warning">Falta {money(r.advancePending)}</span>}</td>
              <td className="num px-4 py-2.5 text-right">{money(r.paid)}</td>
              <td className="num px-4 py-2.5 text-right font-semibold">{money(r.balance)}</td>
              <td className="px-4 py-2.5">{date(r.estimatedDelivery)}</td>
              <td className="px-4 py-2.5"><StatusBadge label={financialStatus[r.financialStatus].label} tone={financialStatus[r.financialStatus].tone} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function PayablesTable({ rows }: { rows: Payable[] }) {
  if (!rows.length) return <EmptyState title="Sin saldos por pagar" />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[820px] text-sm">
        <thead><tr className="border-b border-line text-left text-[11px] uppercase tracking-wider text-stone">
          <th className="px-4 py-2.5">Pedido</th><th className="px-4 py-2.5">Proveedor</th><th className="px-4 py-2.5">Concepto</th><th className="px-4 py-2.5 text-right">Acordado</th>
          <th className="px-4 py-2.5 text-right">Pagado</th><th className="px-4 py-2.5 text-right">Saldo</th><th className="px-4 py-2.5">Entrega</th>
        </tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.assignmentId} className="border-b border-line/70 hover:bg-ivory/60">
              <td className="px-4 py-2.5"><Link href={`/pedidos/${r.orderId}`} className="num font-medium text-coffee hover:underline">{r.orderFolio}</Link></td>
              <td className="px-4 py-2.5"><Link href={`/proveedores/${r.supplierId}`} className="hover:underline">{r.supplierName}</Link></td>
              <td className="px-4 py-2.5 text-stone">{r.description}</td>
              <td className="num px-4 py-2.5 text-right">{money(r.agreedCost)}</td>
              <td className="num px-4 py-2.5 text-right">{money(r.paid)}</td>
              <td className="num px-4 py-2.5 text-right font-semibold">{money(r.balance)}</td>
              <td className="px-4 py-2.5">{date(r.estimatedDelivery)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
