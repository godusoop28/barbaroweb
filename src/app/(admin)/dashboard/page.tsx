"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { FilePlus2, Plus } from "lucide-react";
import { api } from "@/lib/api";
import { date, dateTime, money, monthLabel, monthStartISO, todayISO } from "@/lib/format";
import { actionLabel, orderStatus } from "@/lib/labels";
import type { Activity, DashboardCharts, DashboardSummary } from "@/types/api";
import { PageHeader } from "@/components/layout/app-shell";
import { Card, ErrorState, Skeleton } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { GroupedBars } from "@/components/charts/charts";
import { useSession } from "@/providers/session";

function Stat({ label, value, hint, href }: { label: string; value: React.ReactNode; hint?: string; href?: string }) {
  const body = (
    <div className="card h-full px-5 py-4 transition hover:border-sand">
      <p className="text-[12px] text-stone">{label}</p>
      <p className="num mt-1.5 font-serif text-[28px] leading-none text-coffee">{value}</p>
      {hint && <p className="mt-2 text-[11.5px] text-stone">{hint}</p>}
    </div>
  );
  return href ? <Link href={href} className="block">{body}</Link> : body;
}

const PRESETS = [
  { label: "Este mes", from: () => monthStartISO(), to: () => todayISO() },
  { label: "Últimos 3 meses", from: () => shift(todayISO(), -3), to: () => todayISO() },
  { label: "Este año", from: () => todayISO().slice(0, 4) + "-01-01", to: () => todayISO() },
];
function shift(iso: string, months: number) {
  const [y, m] = iso.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + months, 1));
  return d.toISOString().slice(0, 10);
}

export default function DashboardPage() {
  const { can, me } = useSession();
  const [from, setFrom] = React.useState(monthStartISO());
  const [to, setTo] = React.useState(todayISO());
  const summary = useQuery({ queryKey: ["dashboard", "summary", from, to], queryFn: () => api<DashboardSummary>("/dashboard/summary", { query: { from, to } }) });
  const charts = useQuery({ queryKey: ["dashboard", "charts"], queryFn: () => api<DashboardCharts>("/dashboard/charts") });
  const activity = useQuery({ queryKey: ["dashboard", "activity"], queryFn: () => api<Activity[]>("/dashboard/activity", { query: { limit: 12 } }) });
  const s = summary.data;
  const months = (charts.data?.months ?? []).map((m) => ({ ...m, label: monthLabel(m.month) }));

  return (
    <>
      <PageHeader eyebrow={new Intl.DateTimeFormat("es-MX", { dateStyle: "full", timeZone: "America/Mexico_City" }).format(new Date())}
        title={`Hola${me ? ", " + me.fullName.split(" ")[0] : ""}`} description="Resumen de la operación con información real del sistema."
        actions={<>
          {can("QUOTATIONS_CREATE") && <Link href="/cotizaciones/nueva"><Button><FilePlus2 className="h-4 w-4" />Crear cotización</Button></Link>}
          {can("PRODUCTS_CREATE") && <Link href="/productos/nuevo"><Button variant="outline"><Plus className="h-4 w-4" />Nuevo producto</Button></Link>}
        </>} />

      <div className="card mb-6 flex flex-wrap items-end gap-3 px-5 py-4">
        <Field label="Desde" className="w-40"><Input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="Hasta" className="w-40"><Input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></Field>
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => <Button key={p.label} variant="ghost" size="sm" onClick={() => { setFrom(p.from()); setTo(p.to()); }}>{p.label}</Button>)}
        </div>
        <p className="ml-auto text-xs text-stone">Periodo: {date(from)} – {date(to)}</p>
      </div>

      {summary.error ? <ErrorState message={(summary.error as Error).message} onRetry={() => summary.refetch()} /> : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          {!s ? Array.from({ length: 10 }).map((_, i) => <Skeleton key={i} className="h-[104px] rounded-[14px]" />) : (
            <>
              <Stat label="Productos activos" value={s.activeProducts} href="/productos" />
              <Stat label="Categorías" value={s.categories} />
              {can("QUOTATIONS_VIEW") && <Stat label="Cotizaciones pendientes" value={s.pendingQuotations} hint="Emitidas o enviadas" href="/cotizaciones" />}
              {can("QUOTATIONS_VIEW") && <Stat label="Cotizaciones aceptadas" value={s.acceptedQuotations} hint="Aún sin convertir en pedido" />}
              {can("ORDERS_VIEW") && <Stat label="Pedidos activos" value={s.activeOrders} href="/pedidos" />}
              {can("ORDERS_VIEW") && <Stat label="Pedidos pendientes de anticipo" value={s.ordersPendingAdvance} />}
              {s.quotedAmount != null && <Stat label="Importe cotizado" value={money(s.quotedAmount)} hint="Cotizaciones emitidas en el periodo (no son ventas)" />}
              {s.soldAmount != null && <Stat label="Ventas confirmadas" value={money(s.soldAmount)} hint="Pedidos del periodo (no es dinero cobrado)" />}
              {s.receivableTotal != null && <Stat label="Pendiente por cobrar" value={money(s.receivableTotal)} href="/pagos" />}
              {s.payableTotal != null && <Stat label="Pendiente por pagar" value={money(s.payableTotal)} href="/pagos" />}
              {s.collectedInPeriod != null && <Stat label="Cobros del periodo" value={money(s.collectedInPeriod)} />}
              {s.paidInPeriod != null && <Stat label="Pagos del periodo" value={money(s.paidInPeriod)} />}
            </>
          )}
        </div>
      )}

      <div className="mt-6 grid gap-5 xl:grid-cols-2">
        {can("QUOTATIONS_VIEW") && (
          <Card title="Cotizaciones por mes" description="Número de cotizaciones emitidas (últimos 12 meses)">
            <div className="p-5">{charts.isLoading ? <Skeleton className="h-64" /> : <GroupedBars data={months} xKey="label" series={[{ key: "quotations", name: "Cotizaciones" }]} isMoney={false} />}</div>
          </Card>
        )}
        {can("QUOTATIONS_VIEW") && can("ORDERS_VIEW") && (
          <Card title="Cotizado frente a ventas confirmadas" description="Una cotización no es una venta: compara lo cotizado con los pedidos generados">
            <div className="p-5">{charts.isLoading ? <Skeleton className="h-64" /> : <GroupedBars data={months} xKey="label" series={[{ key: "quoted", name: "Cotizado" }, { key: "sold", name: "Vendido" }]} />}</div>
          </Card>
        )}
        {can("CUSTOMER_PAYMENTS_VIEW") && can("SUPPLIER_PAYMENTS_VIEW") && (
          <Card title="Cobros y pagos registrados" description="Movimientos válidos por mes (la diferencia no es utilidad neta)">
            <div className="p-5">{charts.isLoading ? <Skeleton className="h-64" /> : <GroupedBars data={months} xKey="label" series={[{ key: "collected", name: "Cobros" }, { key: "paid", name: "Pagos a proveedores" }]} />}</div>
          </Card>
        )}
        {can("ORDERS_VIEW") && (
          <Card title="Pedidos por estado">
            <div className="p-5">{charts.isLoading ? <Skeleton className="h-64" /> : (
              <GroupedBars layout="vertical" isMoney={false} height={240} xKey="label"
                data={(charts.data?.ordersByStatus ?? []).map((o) => ({ label: orderStatus[o.status]?.label ?? o.status, count: o.count }))}
                series={[{ key: "count", name: "Pedidos" }]} />
            )}</div>
          </Card>
        )}
      </div>

      <Card title="Actividad reciente" className="mt-6">
        {activity.isLoading ? <div className="p-5"><Skeleton className="h-40" /></div> : !activity.data?.length ? (
          <p className="px-5 py-8 text-center text-sm text-stone">Sin actividad reciente.</p>
        ) : (
          <ul className="divide-y divide-line">
            {activity.data.map((a, i) => (
              <li key={i} className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-center sm:gap-4">
                <span className="w-44 shrink-0 text-xs text-stone">{dateTime(a.at)}</span>
                <span className="w-48 shrink-0 text-xs font-medium text-taupe">{actionLabel[a.action] ?? "Operación"}</span>
                <span className="min-w-0 flex-1 text-sm text-charcoal">{a.description}</span>
                <span className="text-xs text-stone">{a.userEmail}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
