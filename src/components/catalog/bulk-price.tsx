"use client";

import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { dateTime, money } from "@/lib/format";
import { unitName } from "@/lib/labels";
import type { BulkPreview, ConsolidationReport, MaterialReview, MaterialType } from "@/types/api";
import { Button } from "@/components/ui/button";
import { Alert, Card, StatusBadge } from "@/components/ui/feedback";
import { CurrencyInput, Field, Select } from "@/components/ui/field";
import { ConfirmDialog } from "@/components/ui/overlay";

/**
 * Herramienta central de precio por tipo (p. ej. «Telas estándar» a $500/ML). Primero vista previa, luego
 * confirmación. No toca cotizaciones ni pedidos emitidos; la piel y los tipos sin precio estándar no se habilitan.
 */
export function BulkPricePanel({ types }: { types: MaterialType[] }) {
  const qc = useQueryClient();
  const eligible = types.filter((t) => t.bulkPricing && t.active);
  const [typeId, setTypeId] = React.useState(eligible[0] ? String(eligible[0].id) : "");
  const type = eligible.find((t) => String(t.id) === typeId);
  const [price, setPrice] = React.useState(type?.standardPrice != null ? String(type.standardPrice) : "");
  const [unit, setUnit] = React.useState(type?.defaultUnit ?? "ML");
  const [preview, setPreview] = React.useState<BulkPreview | null>(null);
  const [confirm, setConfirm] = React.useState(false);
  React.useEffect(() => {
    setPreview(null);
    setPrice(type?.standardPrice != null ? String(type.standardPrice) : "");
    setUnit(type?.defaultUnit ?? "ML");
  }, [typeId]); // eslint-disable-line react-hooks/exhaustive-deps

  const load = useMutation({
    mutationFn: () => api<BulkPreview>(`/material-types/${typeId}/bulk-price`, { query: { price, unit } }),
    onSuccess: setPreview,
    meta: { silent: true },
    onError: (e: ApiError) => toast.error("No se pudo preparar la vista previa", { description: e.message }),
  });
  const apply = useMutation({
    mutationFn: () => api<{ batchId: string; updated: number }>(`/material-types/${typeId}/bulk-price`, { method: "POST", body: { price: Number(price), unit, expectedAffected: preview!.affected } }),
    meta: { silent: true },
    onSuccess: (r) => {
      setConfirm(false); setPreview(null);
      qc.invalidateQueries({ queryKey: ["materials"] }); qc.invalidateQueries({ queryKey: ["material-types"] }); qc.invalidateQueries({ queryKey: ["materials-review"] });
      toast.success(`Precio actualizado en ${r.updated} materiales`, { description: `Lote ${r.batchId}` });
    },
    onError: (e: ApiError) => { setConfirm(false); toast.error("No se aplicó el cambio", { description: e.message }); if (e.status === 409) load.mutate(); },
  });

  if (eligible.length === 0) return <Alert tone="info">Ningún tipo de material tiene habilitado el precio estándar por tipo.</Alert>;
  return (
    <Card title="Actualizar precio por tipo" description="Sólo para tipos con precio estándar (telas estándar y premium). Las cotizaciones y pedidos ya emitidos conservan su precio.">
      <div className="space-y-4 p-5">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_180px_120px_auto] sm:items-end">
          <Field label="Tipo de material"><Select value={typeId} onChange={(e) => setTypeId(e.target.value)}>{eligible.map((t) => <option key={t.id} value={t.id}>{t.name}{t.standardPrice != null ? ` · actual ${money(t.standardPrice)}` : ""}</option>)}</Select></Field>
          <Field label="Nuevo precio"><CurrencyInput value={price} onChange={(e) => { setPrice(e.target.value); setPreview(null); }} /></Field>
          <Field label="Unidad"><Select value={unit} onChange={(e) => { setUnit(e.target.value); setPreview(null); }}><option value="ML">ML</option><option value="M2">M2</option><option value="PZA">PZA</option></Select></Field>
          <Button variant="outline" loading={load.isPending} disabled={!(Number(price) > 0)} onClick={() => load.mutate()}>Vista previa</Button>
        </div>
        {preview && (
          <div className="space-y-3">
            <Alert tone={preview.affected ? "info" : "success"}>
              {preview.affected
                ? <>Cambiarán <b>{preview.affected}</b> de {preview.total} materiales de «{preview.typeName}» a <b>{money(preview.newPrice)}/{preview.unit}</b>. {preview.unchanged} ya tienen ese precio.</>
                : <>Todos los materiales de «{preview.typeName}» ya tienen {money(preview.newPrice)}/{preview.unit}.</>}
              <span className="mt-1 block text-xs">{preview.notice}</span>
            </Alert>
            <div className="max-h-80 overflow-auto rounded-xl border border-line">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-ivory text-left text-xs text-stone"><tr><th className="px-3 py-2">Material</th><th className="px-3 py-2 text-right">Actual</th><th className="px-3 py-2 text-right">Nuevo</th><th className="px-3 py-2" /></tr></thead>
                <tbody className="divide-y divide-line">
                  {preview.rows.map((r) => (
                    <tr key={r.materialId} className={r.changes ? "" : "text-stone"}>
                      <td className="px-3 py-1.5">{r.name}{!r.active && <span className="text-xs text-stone"> · inactivo</span>}</td>
                      <td className="num px-3 py-1.5 text-right">{r.currentPrice != null ? `${money(r.currentPrice)}/${r.currentUnit}` : "Pendiente"}</td>
                      <td className="num px-3 py-1.5 text-right">{money(r.newPrice)}/{r.newUnit}</td>
                      <td className="px-3 py-1.5">{r.changes ? <StatusBadge label="Cambia" tone="accent" /> : <StatusBadge label="Sin cambio" tone="neutral" />}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {preview.excluded.length > 0 && (
              <Alert tone="warning" title={`${preview.excluded.length} excluidos (requieren revisión)`}>
                <ul className="list-disc pl-5">{preview.excluded.map((x) => <li key={x.materialId}>{x.name}: {x.reason}</li>)}</ul>
              </Alert>
            )}
            <div className="flex justify-end"><Button disabled={!preview.affected} onClick={() => setConfirm(true)}>Aplicar a {preview.affected} materiales</Button></div>
          </div>
        )}
      </div>
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Confirmar actualización masiva" confirmLabel="Aplicar" loading={apply.isPending}
        description={preview ? `Se actualizarán ${preview.affected} materiales de «${preview.typeName}» a ${money(preview.newPrice)}/${preview.unit}. Queda registrado en la bitácora y en el historial de precios.` : ""}
        onConfirm={() => apply.mutate()} />
    </Card>
  );
}

/** Revisión del catálogo: resultado de las migraciones, pendientes y posibles productos duplicados (sólo se informan). */
export function CatalogReviewPanel() {
  const review = useQuery({ queryKey: ["materials-review"], queryFn: () => api<MaterialReview>("/materials/review") });
  const report = useQuery({ queryKey: ["consolidation-report"], queryFn: () => api<ConsolidationReport>("/products/consolidation-report") });
  const r = review.data;
  return (
    <div className="space-y-5">
      {review.error && <Alert tone="danger">{(review.error as Error).message}</Alert>}
      {r && (
        <Card title="Precios por tipo">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-ivory text-left text-xs text-stone"><tr><th className="px-4 py-2">Tipo</th><th className="px-4 py-2 text-right">Precio estándar</th><th className="px-4 py-2 text-right">Materiales</th><th className="px-4 py-2 text-right">Con precio estándar</th><th className="px-4 py-2 text-right">Precio pendiente</th><th className="px-4 py-2 text-right">Por clasificar</th></tr></thead>
              <tbody className="divide-y divide-line">
                {r.types.map((t) => (
                  <tr key={t.typeId}>
                    <td className="px-4 py-2">{t.typeName} <span className="text-xs text-stone">{t.code}</span></td>
                    <td className="num px-4 py-2 text-right">{t.bulkPricing && t.standardPrice != null ? `${money(t.standardPrice)}/${t.defaultUnit ?? ""}` : "—"}</td>
                    <td className="num px-4 py-2 text-right">{t.total}</td>
                    <td className="num px-4 py-2 text-right">{t.bulkPricing ? t.atStandardPrice : "—"}</td>
                    <td className="num px-4 py-2 text-right">{t.pendingPrice || "—"}</td>
                    <td className="num px-4 py-2 text-right">{t.pendingClassification || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      {r && r.pending.length > 0 && (
        <Card title={`Materiales pendientes (${r.pendingTotal})`} description="No se cambiaron automáticamente: requieren información del cliente.">
          <ul className="max-h-80 divide-y divide-line overflow-y-auto">
            {r.pending.map((m) => <li key={m.id} className="flex flex-wrap justify-between gap-2 px-5 py-2 text-sm"><span>{m.name} <span className="text-xs text-stone">· {m.typeName} · {unitName[m.unitCode] ?? m.unitCode}</span></span><span className="text-xs text-warning">{m.reason}</span></li>)}
          </ul>
        </Card>
      )}
      {r && r.notes.length > 0 && (
        <Card title="Notas de las migraciones">
          <ul className="max-h-80 divide-y divide-line overflow-y-auto">
            {r.notes.map((n) => <li key={n.id} className="px-5 py-2 text-sm"><span className="text-xs text-stone">{n.migration} · {dateTime(n.createdAt)}</span><span className="block">{n.note}</span></li>)}
          </ul>
        </Card>
      )}
      {report.data && (
        <Card title="Posibles productos duplicados" description={report.data.notice}>
          {report.data.items.length === 0 ? <p className="p-5 text-sm text-stone">No se detectaron grupos.</p> : (
            <ul className="divide-y divide-line">
              {report.data.items.map((g, i) => (
                <li key={i} className="space-y-1 px-5 py-3 text-sm">
                  <p className="font-medium">{g.categoryName} · {g.prefix} <span className="text-xs font-normal text-stone">{g.reason}</span></p>
                  <p className="flex flex-wrap gap-2">{g.products.map((p) => <Link key={p.id} href={`/productos/${p.id}`} className="num rounded-md border border-line px-2 py-0.5 text-xs text-coffee hover:bg-sand/30">{p.baseCode}{!p.active && " (inactivo)"}</Link>)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </div>
  );
}
