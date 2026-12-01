"use client";

import * as React from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { AlertTriangle, Check, Copy, Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { money } from "@/lib/format";
import type { ConfiguratorData, PricingResponse } from "@/types/api";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Alert, ErrorState, LoadingSkeleton, Skeleton } from "@/components/ui/feedback";
import { ImageGallery, Thumb } from "./media";
import { PriceBreakdown } from "./price-breakdown";

export type ConfiguredItem = { productId: number; sizeId: number | null; selections: { attributeId: number; optionId: number }[]; quantity: number; pricing: PricingResponse };

export type InitialConfig = { sizeId?: number | null; selections?: { attributeId: number; optionId: number }[]; quantity?: number };

/**
 * Configurador interno: elige tamaño y características; el precio SIEMPRE lo calcula el backend.
 * Las solicitudes se agrupan (espera de 250 ms) y TanStack Query descarta respuestas obsoletas,
 * por lo que seleccionar rápido nunca muestra un precio de una combinación anterior.
 */
export function VariantConfigurator({ productId, initial, onAdd, addLabel = "Agregar a cotización", compactGallery, onResult }: {
  productId: number; initial?: InitialConfig; onAdd?: (item: ConfiguredItem) => void; addLabel?: string; compactGallery?: boolean;
  onResult?: (c: { sizeId: number | null; selections: { attributeId: number; optionId: number }[]; configCode: string }) => void;
}) {
  const data = useQuery({ queryKey: ["configurator", productId], queryFn: () => api<ConfiguratorData>(`/products/${productId}/attributes`) });
  const [sizeId, setSizeId] = React.useState<number | null>(initial?.sizeId ?? null);
  const [sel, setSel] = React.useState<Record<number, number | null>>({});
  const [qty, setQty] = React.useState(initial?.quantity ?? 1);
  const [ready, setReady] = React.useState(false);

  React.useEffect(() => {
    if (!data.data || ready) return;
    const d = data.data;
    const s: Record<number, number | null> = {};
    d.attributes.forEach((a) => { s[a.attributeId] = a.defaultOptionId ?? null; });
    initial?.selections?.forEach((x) => { s[x.attributeId] = x.optionId; });
    setSel(s);
    if (sizeId === null && d.sizes.length) setSizeId(initial?.sizeId ?? d.sizes[0].id);
    setReady(true);
  }, [data.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const request = React.useMemo(() => ({
    productId, sizeId, quantity: qty,
    selections: Object.entries(sel).filter(([, v]) => v != null).map(([a, o]) => ({ attributeId: Number(a), optionId: o as number })),
  }), [productId, sizeId, sel, qty]);
  const [debounced, setDebounced] = React.useState(request);
  React.useEffect(() => { const t = setTimeout(() => setDebounced(request), 250); return () => clearTimeout(t); }, [request]);

  const price = useQuery({
    queryKey: ["pricing", debounced], enabled: ready, placeholderData: keepPreviousData,
    queryFn: ({ signal }) => api<PricingResponse>("/pricing/calculate", { method: "POST", body: debounced, signal }),
  });
  const stale = price.isFetching || debounced !== request;
  React.useEffect(() => {
    if (price.data && onResult) onResult({ sizeId: debounced.sizeId, selections: debounced.selections, configCode: price.data.configCode });
  }, [price.data]); // eslint-disable-line react-hooks/exhaustive-deps

  if (data.isLoading) return <LoadingSkeleton rows={8} />;
  if (data.error || !data.data) return <ErrorState message={(data.error as Error)?.message} onRetry={() => data.refetch()} />;
  const d = data.data;
  const chosen = new Set(Object.values(sel).filter(Boolean) as number[]);
  const blocked = (optionId: number) => d.constraints.find((c) =>
    (c.optionAId === optionId && ((c.optionBId && chosen.has(c.optionBId)) || (c.sizeId && c.sizeId === sizeId) && !c.optionBId)) ||
    (c.optionBId === optionId && chosen.has(c.optionAId)));
  const r = price.data;

  return (
    <div className={cn("grid gap-6", compactGallery ? "lg:grid-cols-[minmax(0,1fr)_340px]" : "lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)_340px]")}>
      {!compactGallery && (
        <div>
          <ImageGallery images={d.images.map((i) => ({ url: i.file.url, caption: i.caption }))} alt={d.name} />
          <p className="eyebrow mt-5">{d.categoryName}</p>
          <h3 className="font-serif text-2xl text-coffee">{d.name}</h3>
          <p className="num mt-0.5 text-sm text-stone">{d.baseCode}</p>
          {(d.commercialDescription || d.description) && <p className="mt-3 text-sm leading-relaxed text-charcoal/90">{d.commercialDescription ?? d.description}</p>}
          {d.images.length > 0 && <p className="mt-3 text-[11px] text-stone">Las fotografías corresponden al modelo base; no representan cada combinación.</p>}
        </div>
      )}

      <div className="space-y-6">
        {!d.active && <Alert tone="warning">Este producto está desactivado; no puede cotizarse.</Alert>}
        {d.sizes.length > 0 && (
          <fieldset>
            <legend className="label">Tamaño</legend>
            <div className="flex flex-wrap gap-2">
              {d.sizes.map((s) => {
                const blockedSize = d.constraints.find((c) => c.sizeId === s.id && !c.optionBId && chosen.has(c.optionAId));
                return (
                  <button key={s.id} type="button" onClick={() => setSizeId(s.id)} aria-pressed={sizeId === s.id} title={blockedSize?.reason}
                    className={cn("rounded-xl border px-4 py-2.5 text-left text-sm transition", sizeId === s.id ? "border-coffee bg-coffee text-warm" : "border-line bg-white hover:border-taupe",
                      blockedSize && sizeId !== s.id && "opacity-50")}>
                    <span className="block font-medium">{s.name}</span>
                    {s.dimensionsText && <span className={cn("block text-[11px]", sizeId === s.id ? "text-sand" : "text-stone")}>{s.dimensionsText}</span>}
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}

        {d.attributes.map((a) => (
          <fieldset key={a.attributeId}>
            <legend className="label">{a.attributeName}{!a.required && <span className="ml-1 font-normal text-stone">(opcional)</span>}</legend>
            <div className="flex flex-wrap gap-2">
              {!a.required && (
                <button type="button" onClick={() => setSel((p) => ({ ...p, [a.attributeId]: null }))} aria-pressed={sel[a.attributeId] == null}
                  className={cn("rounded-xl border px-3 py-2 text-sm", sel[a.attributeId] == null ? "border-coffee ring-1 ring-coffee" : "border-line bg-white")}>Ninguno</button>
              )}
              {a.options.map((o) => {
                const active = sel[a.attributeId] === o.optionId;
                const b = !active ? blocked(o.optionId) : undefined;
                return (
                  <button key={o.optionId} type="button" onClick={() => setSel((p) => ({ ...p, [a.attributeId]: o.optionId }))} aria-pressed={active}
                    title={b ? `No disponible: ${b.reason}` : o.materialName ?? o.name}
                    className={cn("flex items-center gap-2 rounded-xl border bg-white py-1.5 pl-1.5 pr-3 text-sm transition", active ? "border-coffee ring-1 ring-coffee" : "border-line hover:border-taupe", b && "opacity-45")}>
                    {o.image ? <Thumb url={o.image.url} alt={o.name} className="h-8 w-8" rounded="rounded-lg" />
                      : o.colorHex ? <span className="h-8 w-8 rounded-lg border border-line" style={{ background: o.colorHex }} aria-hidden />
                      : <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ivory text-[10px] font-semibold text-stone">{o.code}</span>}
                    <span className="text-left leading-tight">
                      <span className="block">{o.name}</span>
                      {o.gradeName && <span className="block text-[11px] text-stone">{o.gradeName}</span>}
                    </span>
                    {active && <Check className="h-3.5 w-3.5 text-coffee" aria-hidden />}
                  </button>
                );
              })}
            </div>
          </fieldset>
        ))}

        <div>
          <span className="label">Cantidad</span>
          <div className="inline-flex items-center rounded-lg border border-line bg-white">
            <button type="button" className="px-3 py-2 text-stone hover:text-charcoal" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Disminuir cantidad"><Minus className="h-4 w-4" /></button>
            <input type="number" min={1} max={10000} value={qty} onChange={(e) => setQty(Math.max(1, Math.min(10000, Number(e.target.value) || 1)))}
              className="num w-16 border-x border-line py-2 text-center text-sm outline-none" aria-label="Cantidad" />
            <button type="button" className="px-3 py-2 text-stone hover:text-charcoal" onClick={() => setQty((q) => Math.min(10000, q + 1))} aria-label="Aumentar cantidad"><Plus className="h-4 w-4" /></button>
          </div>
        </div>
        {d.dimensionsText && !d.sizes.length && <p className="text-sm text-stone">Medidas: {d.dimensionsText}</p>}
      </div>

      <aside className="card h-fit p-5 lg:sticky lg:top-20">
        <p className="eyebrow">Código de configuración</p>
        <div className="mt-1 flex items-center gap-2">
          {r ? <p className="num break-all font-medium text-charcoal">{r.configCode}</p> : <Skeleton className="h-5 w-40" />}
          {r && (
            <button type="button" className="rounded p-1 text-stone hover:bg-sand/40" aria-label="Copiar código"
              onClick={() => { void navigator.clipboard?.writeText(r.configCode); toast.success("Código copiado"); }}><Copy className="h-3.5 w-3.5" /></button>
          )}
        </div>
        <div className={cn("mt-4 transition-opacity", stale && "opacity-60")} aria-live="polite" aria-busy={stale}>
          {price.error ? <Alert tone="danger">{(price.error as Error).message}</Alert> : !r ? <Skeleton className="h-40" /> : (
            <>
              <p className="text-xs text-stone">Precio unitario</p>
              <p className="num font-serif text-4xl text-coffee">{r.valid ? money(r.unitPrice) : "—"}</p>
              {r.valid && qty > 1 && <p className="text-sm text-stone">Importe: <span className="num text-charcoal">{money(r.grossAmount)}</span> por {qty} piezas</p>}
              {!r.valid && (
                <div className="mt-3 rounded-lg border border-warning/30 bg-warning-soft p-3 text-[13px] text-warning" role="alert">
                  <p className="flex items-center gap-1.5 font-medium"><AlertTriangle className="h-4 w-4" />Configuración incompleta</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5">{r.errors.map((e, i) => <li key={i}>{e.message}</li>)}</ul>
                </div>
              )}
              {r.warnings.length > 0 && <Alert tone="info" className="mt-3">{r.warnings.map((w) => w.message).join(" ")}</Alert>}
              {r.valid && <div className="mt-5 border-t border-line pt-4"><PriceBreakdown result={r} /></div>}
            </>
          )}
        </div>
        {onAdd && (
          <Button className="mt-5 w-full" size="lg" disabled={!r?.valid || stale || !d.active}
            onClick={() => r && onAdd({ productId, sizeId, selections: request.selections, quantity: qty, pricing: r })}>{addLabel}</Button>
        )}
      </aside>
    </div>
  );
}
