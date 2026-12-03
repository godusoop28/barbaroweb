"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { money } from "@/lib/format";
import type { CatalogSource } from "@/types/api";
import { Alert, Card, EmptyState, KeyValue, LoadingSkeleton, StatusBadge } from "@/components/ui/feedback";

const status: Record<string, { label: string; tone: "success" | "warning" | "neutral" }> = {
  EXTRACTED: { label: "Extraído del catálogo", tone: "neutral" },
  VERIFIED: { label: "Verificado", tone: "success" },
  CONFIRMED_BY_BARBARO: { label: "Confirmado por Barbaro", tone: "success" },
  PENDING_CONFIRMATION: { label: "Pendiente de confirmación", tone: "warning" },
};

export function useCatalogSource(productId: number) {
  return useQuery({ queryKey: ["product", productId, "catalog-source"], queryFn: () => api<CatalogSource>(`/products/${productId}/catalog-source`) });
}

/**
 * Origen del producto en el catálogo publicado. Los precios son referencias comerciales sin IVA:
 * no son costos ni se usan para calcular el precio operativo.
 */
export function CatalogSourcePanel({ productId }: { productId: number }) {
  const q = useCatalogSource(productId);
  if (!q.data) return <LoadingSkeleton rows={4} />;
  const { source, priceReferences, identifiedMaterials } = q.data;
  if (!source && priceReferences.length === 0) {
    return <Card><EmptyState title="Sin referencia de catálogo" description="Este producto no se registró desde el catálogo publicado." /></Card>;
  }
  const alternatives = identifiedMaterials.filter((m) => m.alternativeGroup);
  return (
    <div className="space-y-5">
      {source && (
        <Card title="Ficha del catálogo" description={`${source.document}${source.page ? ` · página ${source.page}` : ""}`}>
          <dl className="grid gap-4 p-5 sm:grid-cols-2">
            <KeyValue label="Código original" value={source.originalCatalogCode ?? "—"} />
            <KeyValue label="Presentación" value={source.presentationLabel ?? "—"} />
            <KeyValue label="Tapicería" value={source.upholstery ?? "—"} />
            {source.imageNote && <KeyValue label="Fotografía" value={source.imageNote} />}
            {source.notes.length > 0 && <KeyValue className="sm:col-span-2" label="Notas de la ficha" value={source.notes.join(" · ")} />}
            {source.originalText && <KeyValue className="sm:col-span-2" label="Texto original" value={<span className="whitespace-pre-line text-xs">{source.originalText}</span>} />}
          </dl>
          {source.pending.length > 0 && (
            <div className="px-5 pb-4"><Alert tone="warning" title="Datos pendientes"><ul className="list-disc pl-5">{source.pending.map((x) => <li key={x}>{x}</li>)}</ul></Alert></div>
          )}
          {source.flags.length > 0 && (
            <div className="px-5 pb-5"><Alert tone="info" title="Observaciones para revisión"><ul className="list-disc pl-5">{source.flags.map((x) => <li key={x}>{x}</li>)}</ul></Alert></div>
          )}
        </Card>
      )}
      <Card title="Precios publicados en el catálogo" description="Referencia histórica de venta, sin IVA. No es un costo de fabricación ni el precio con el que se cotiza.">
        {priceReferences.length === 0 ? <p className="px-5 pb-5 text-sm text-stone">El catálogo no publica precio para esta presentación.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-ivory text-left text-xs text-stone">
                <tr><th className="px-4 py-2">Condición</th><th className="px-4 py-2 text-right">Precio de referencia</th><th className="px-4 py-2">Texto original</th><th className="px-4 py-2">Página</th><th className="px-4 py-2">Estado</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {priceReferences.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-2">{r.materialCondition ?? "Precio único"}</td>
                    <td className="num px-4 py-2 text-right">{r.referencePriceMxn != null ? money(r.referencePriceMxn) : <span className="text-warning">Por confirmar</span>}</td>
                    <td className="px-4 py-2 text-xs text-stone">{r.originalText}{r.sourceNotes && <span className="block text-warning">{r.sourceNotes}</span>}</td>
                    <td className="num px-4 py-2">{r.page ?? "—"}</td>
                    <td className="px-4 py-2"><StatusBadge label={status[r.verificationStatus]?.label ?? r.verificationStatus} tone={status[r.verificationStatus]?.tone} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Card title="Materiales mencionados en la ficha" description="Sólo referencia: no es la composición de fabricación. Selecciona materiales y cantidades en «Editar».">
        {identifiedMaterials.length === 0 ? <p className="px-5 pb-5 text-sm text-stone">La ficha no menciona materiales específicos.</p> : (
          <ul className="divide-y divide-line">
            {identifiedMaterials.map((m) => (
              <li key={m.materialId} className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 text-sm">
                <span><span className="font-medium">{m.name}</span> <span className="text-stone">· {m.typeName}{m.role ? ` · ${m.role}` : ""}</span></span>
                <span className="flex gap-2">
                  {m.alternativeGroup && <StatusBadge label="Alternativa" tone="neutral" />}
                  {m.pricePending && <StatusBadge label="Precio pendiente" tone="warning" />}
                </span>
              </li>
            ))}
          </ul>
        )}
        {alternatives.length > 1 && <p className="px-5 pb-4 text-xs text-stone">Las maderas marcadas como alternativa no se suman: se elige una por fabricación.</p>}
      </Card>
    </div>
  );
}
