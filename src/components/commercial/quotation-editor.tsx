"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PackageSearch, Pencil, Ruler, SlidersHorizontal, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { date, money } from "@/lib/format";
import { priceSource } from "@/lib/labels";
import type { CustomDimensionsRequest, LineOverrides, Page, ProductListItem, QuotationDetail, Selection } from "@/types/api";
import { PENDING_ITEM_KEY } from "@/lib/constants";
import { toNumberOrNull } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Alert, Card, StatusBadge } from "@/components/ui/feedback";
import { Checkbox, CurrencyInput, Field, Input, PercentageInput, Select, Textarea } from "@/components/ui/field";
import { Thumb } from "@/components/catalog/media";
import { useCommercial } from "@/hooks/use-catalog";
import { useSession } from "@/providers/session";
import { CustomerSelector, type CustomerRefValue } from "./customer-selector";
import { ItemConfigurator, type ConfiguredItem, type ItemDraft } from "./item-configurator";

/** Partida en edición. Los importes definitivos los calcula y guarda la API. */
type Line = {
  key: string; id?: number; productId: number; quantity: number; discountType: "" | "PERCENT" | "AMOUNT"; discountValue: string;
  customDimensions: CustomDimensionsRequest | null; baseCode: string; categoryName?: string; imageUrl?: string; dimensionsText?: string; unitPrice: number;
  selections: Selection[]; freightAmount: number | null; packagingAmount: number | null; manualUnitPrice: number | null; optionsText?: string;
  overrides: LineOverrides | null;
};
type Draft = ItemDraft;

let seq = 0;
const k = () => `l${++seq}`;

function ProductPicker({ onPick }: { onPick: (productId: number) => void }) {
  const [q, setQ] = React.useState("");
  const [debounced, setDebounced] = React.useState("");
  React.useEffect(() => { const t = setTimeout(() => setDebounced(q.trim()), 300); return () => clearTimeout(t); }, [q]);
  const list = useQuery({ queryKey: ["products", "picker", debounced], enabled: debounced.length > 0, queryFn: () => api<Page<ProductListItem>>("/products", { query: { q: debounced, active: true, size: 10 } }) });
  return (
    <div className="relative">
      <div className="relative">
        <PackageSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone" />
        <Input className="pl-9" placeholder="Busca por código (ej. SOF-001)" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar producto por código"
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); const first = list.data?.content[0]; if (first) { onPick(first.id); setQ(""); } } }} />
      </div>
      {debounced && (list.data?.content.length ?? 0) > 0 && (
        <ul className="absolute z-20 mt-1 max-h-80 w-full overflow-y-auto rounded-xl border border-line bg-warm p-1 shadow-xl">
          {list.data!.content.map((p) => (
            <li key={p.id}>
              <button type="button" className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-sand/40" onClick={() => { onPick(p.id); setQ(""); }}>
                <Thumb url={p.mainImage?.url} alt={p.baseCode} className="h-9 w-12" />
                <span className="min-w-0 flex-1"><span className="num block font-medium">{p.baseCode}</span><span className="text-xs text-stone">{p.categoryName}{p.dimensionsText && ` · ${p.dimensionsText}`}</span></span>
                {p.customDimensionsEnabled && <StatusBadge label="Medida especial" tone="accent" />}
                {!p.priceReady && <StatusBadge label="Precio pendiente" tone="warning" />}
              </button>
            </li>
          ))}
        </ul>
      )}
      {debounced && list.data && list.data.content.length === 0 && <p className="mt-2 text-sm text-stone">No hay productos activos con ese código.</p>}
    </div>
  );
}

/** Ventana para agregar o editar una partida: cantidad y, si el producto lo permite, medida especial. */
export function QuotationEditor({ quotation }: { quotation?: QuotationDetail }) {
  const router = useRouter();
  const qc = useQueryClient();
  const { can } = useSession();
  const commercial = useCommercial();
  const [customer, setCustomer] = React.useState<CustomerRefValue | null>(quotation ? quotation.customer : null);
  const [lines, setLines] = React.useState<Line[]>(() => (quotation?.items ?? []).map((i) => ({
    key: k(), id: i.id, productId: i.productId, quantity: i.quantity, discountType: i.discountType ?? "", discountValue: i.discountValue ? String(i.discountValue) : "",
    customDimensions: i.custom ? { unit: i.custom.unit, length: i.custom.requestedLength ?? null, width: i.custom.requestedWidth ?? null, height: i.custom.requestedHeight ?? null, diameter: i.custom.requestedDiameter ?? null } : null,
    baseCode: i.baseCode, categoryName: i.categoryName, imageUrl: i.imageUrl, dimensionsText: i.custom?.requestedDimensionsText ?? i.dimensionsText, unitPrice: i.unitPrice,
    selections: i.selections ?? [], freightAmount: i.freightAmount ?? null, packagingAmount: i.packagingAmount ?? null, manualUnitPrice: i.manualPrice ? i.unitPrice : null,
    optionsText: i.optionsText ?? undefined, overrides: i.overrides ?? null,
  })));
  const [h, setH] = React.useState({
    validUntil: quotation?.validUntil ?? "", deliveryAddress: quotation?.deliveryAddress ?? "", notes: quotation?.notes ?? "",
    applyTax: quotation?.applyTax ?? true, advancePercent: quotation ? String(quotation.advancePercent) : "",
    generalDiscountType: quotation?.generalDiscountType ?? "", generalDiscountValue: quotation?.generalDiscountValue ? String(quotation.generalDiscountValue) : "",
  });
  const [draft, setDraft] = React.useState<Draft | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [dirty, setDirty] = React.useState(false);
  const canDiscount = can("QUOTATIONS_DISCOUNT");

  React.useEffect(() => {
    if (quotation) return;
    const raw = sessionStorage.getItem(PENDING_ITEM_KEY);
    if (raw) {
      sessionStorage.removeItem(PENDING_ITEM_KEY);
      try {
        const p = JSON.parse(raw);
        if (p?.productId) setDraft({ productId: p.productId, quantity: p.quantity ?? 1, customDimensions: p.customDimensions ?? null, selections: p.selections ?? [], overrides: p.overrides ?? null });
      } catch { /* ignorar */ }
    }
  }, [quotation]);

  const confirmItem = (line: ConfiguredItem) => {
    if (draft?.editKey) {
      setLines((ls) => ls.map((l) => (l.key === draft.editKey ? { ...line, id: undefined, key: l.key, discountType: l.discountType, discountValue: l.discountValue } : l)));
    } else {
      setLines((ls) => [...ls, { ...line, key: k(), discountType: "", discountValue: "" }]);
    }
    toast.success(draft?.editKey ? "Partida actualizada" : "Partida agregada", { description: line.baseCode });
    setDraft(null);
    setDirty(true);
  };

  const save = useMutation({
    mutationFn: () => {
      const body = {
        customerId: customer!.id, validUntil: h.validUntil || null, deliveryAddress: h.deliveryAddress || null, notes: h.notes || null,
        applyTax: h.applyTax, advancePercent: toNumberOrNull(h.advancePercent),
        generalDiscountType: h.generalDiscountType || null, generalDiscountValue: toNumberOrNull(h.generalDiscountValue),
        items: lines.map((l) => ({ id: l.id ?? null, productId: l.productId, quantity: l.quantity, discountType: l.discountType || null,
          discountValue: toNumberOrNull(l.discountValue), customDimensions: l.customDimensions, description: null, overrides: l.overrides,
          selections: l.selections, freightAmount: l.freightAmount, packagingAmount: l.packagingAmount, manualUnitPrice: l.manualUnitPrice })),
        version: quotation?.version,
      };
      return quotation ? api<QuotationDetail>(`/quotations/${quotation.id}`, { method: "PATCH", body }) : api<QuotationDetail>("/quotations", { method: "POST", body });
    },
    meta: { silent: true },
    onSuccess: (q) => {
      qc.setQueryData(["quotation", q.id], q);
      qc.invalidateQueries({ queryKey: ["quotations"] });
      toast.success(quotation ? "Borrador actualizado" : "Cotización creada", { description: `Folio ${q.folio} · Total ${money(q.total)}` });
      setDirty(false);
      router.push(`/cotizaciones/${q.id}`);
    },
    onError: (e: ApiError) => setError(e.message),
  });

  const preliminary = lines.reduce((a, l) => a + l.unitPrice * l.quantity, 0);
  const setHeader = (patch: Partial<typeof h>) => { setH((x) => ({ ...x, ...patch })); setDirty(true); };
  const updLine = (key: string, patch: Partial<Line>) => { setLines((ls) => ls.map((x) => (x.key === key ? { ...x, ...patch } : x))); setDirty(true); };

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-5">
        <Card title="1. Cliente" description="Búscalo o regístralo en el momento sólo con su nombre.">
          <div className="p-5"><CustomerSelector value={customer} onChange={(c) => { setCustomer(c); setDirty(true); }} /></div>
        </Card>

        <Card title="2. Productos" description="Busca el mueble por código y personaliza tela, madera o medida. Cada partida es independiente.">
          <div className="space-y-4 p-5">
            <ProductPicker onPick={(productId) => setDraft({ productId, quantity: 1, customDimensions: null })} />
            {lines.length === 0 ? <p className="py-6 text-center text-sm text-stone">Aún no hay partidas.</p> : (
              <ul className="divide-y divide-line rounded-xl border border-line bg-white">
                {lines.map((l, idx) => (
                  <li key={l.key} className="grid gap-3 p-4 md:grid-cols-[64px_minmax(0,1fr)_auto]">
                    <Thumb url={l.imageUrl} alt={l.baseCode} className="h-14 w-16" />
                    <div className="min-w-0">
                      <p className="font-medium"><span className="num">{idx + 1}. {l.baseCode}</span> <span className="text-xs font-normal text-stone">{l.categoryName}</span></p>
                      <p className="mt-0.5 text-xs text-stone">{l.dimensionsText}</p>
                      {l.optionsText && <p className="mt-1 text-xs text-charcoal">{l.optionsText}</p>}
                      <div className="mt-1 flex flex-wrap gap-3">
                        {l.customDimensions && <p className="inline-flex items-center gap-1 text-xs text-taupe"><Ruler className="h-3.5 w-3.5" />Medida especial</p>}
                        {l.overrides && <p className="inline-flex items-center gap-1 text-xs text-taupe"><SlidersHorizontal className="h-3.5 w-3.5" />Con ajustes
                          {l.overrides.customPriceMode && ` · ${priceSource[l.overrides.customPriceMode === "SPECIAL" ? "SPECIAL" : l.overrides.customPriceMode === "PROPORTIONAL" ? "CUSTOM_PROPORTIONAL" : "CUSTOM_RECALCULATED"]}`}</p>}
                        {l.manualUnitPrice != null && <p className="text-xs text-warning">Precio manual</p>}
                      </div>
                      <div className="mt-3 flex flex-wrap items-end gap-3">
                        <Field label="Cantidad" className="w-24"><Input type="number" min={1} value={l.quantity} onChange={(e) => updLine(l.key, { quantity: Math.max(1, Number(e.target.value) || 1) })} /></Field>
                        {canDiscount && (
                          <>
                            <Field label="Descuento" className="w-36">
                              <Select value={l.discountType} onChange={(e) => updLine(l.key, { discountType: e.target.value as Line["discountType"] })}>
                                <option value="">Sin descuento</option><option value="PERCENT">Porcentaje</option><option value="AMOUNT">Monto</option>
                              </Select>
                            </Field>
                            {l.discountType && <Field label={l.discountType === "PERCENT" ? "%" : "$"} className="w-28"><Input type="number" min={0} step="0.01" value={l.discountValue} onChange={(e) => updLine(l.key, { discountValue: e.target.value })} /></Field>}
                          </>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-row items-start justify-between gap-2 md:flex-col md:items-end">
                      <div className="text-right"><p className="text-xs text-stone">Precio unitario (sin IVA)</p><p className="num font-medium">{money(l.unitPrice)}</p></div>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" aria-label="Personalizar partida" onClick={() => setDraft({ productId: l.productId, quantity: l.quantity, customDimensions: l.customDimensions, selections: l.selections,
                          freightAmount: l.freightAmount, packagingAmount: l.packagingAmount, manualUnitPrice: l.manualUnitPrice, overrides: l.overrides, editKey: l.key })}><Pencil className="h-4 w-4" /></Button>
                        <Button variant="ghost" size="icon" className="text-danger" aria-label="Quitar partida" onClick={() => { setLines((ls) => ls.filter((x) => x.key !== l.key)); setDirty(true); }}><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {quotation && <p className="text-xs text-stone">Las partidas existentes conservan el precio con el que se agregaron. Usa «Actualizar precios» en el detalle para recalcularlas.</p>}
          </div>
        </Card>

        <Card title="3. Condiciones" description="El flete y el emplaye se toman de la configuración de cada producto.">
          <div className="grid gap-4 p-5 md:grid-cols-2">
            <Field label="IVA" className="md:col-span-2"><Checkbox label="Agregar IVA (16%)" description="Desactívalo para cotizar sin IVA." checked={h.applyTax} onChange={(e) => setHeader({ applyTax: e.target.checked })} /></Field>
            <Field label="Vigencia hasta" hint={`Por defecto ${commercial.data?.quotationValidityDays ?? 15} días`}><Input type="date" value={h.validUntil} onChange={(e) => setHeader({ validUntil: e.target.value })} /></Field>
            <Field label="Anticipo requerido" hint={`Por defecto ${commercial.data?.advancePercent ?? "—"}%`}><PercentageInput value={h.advancePercent} placeholder={String(commercial.data?.advancePercent ?? "")} onChange={(e) => setHeader({ advancePercent: e.target.value })} /></Field>
            {canDiscount && (
              <>
                <Field label="Descuento general" hint={`Máximo total permitido: ${commercial.data?.maxDiscountPercent ?? "—"}%`}>
                  <Select value={h.generalDiscountType} onChange={(e) => setHeader({ generalDiscountType: e.target.value })}><option value="">Sin descuento</option><option value="PERCENT">Porcentaje</option><option value="AMOUNT">Monto</option></Select>
                </Field>
                <Field label="Valor del descuento general">{h.generalDiscountType === "AMOUNT" ? <CurrencyInput value={h.generalDiscountValue} onChange={(e) => setHeader({ generalDiscountValue: e.target.value })} /> : <PercentageInput value={h.generalDiscountValue} disabled={!h.generalDiscountType} onChange={(e) => setHeader({ generalDiscountValue: e.target.value })} />}</Field>
              </>
            )}
            <Field label="Dirección de entrega" className="md:col-span-2" hint="Si se deja vacía se usa la del cliente"><Input value={h.deliveryAddress} onChange={(e) => setHeader({ deliveryAddress: e.target.value })} /></Field>
            <Field label="Observaciones (aparecen en el PDF)" className="md:col-span-2"><Textarea rows={3} value={h.notes} onChange={(e) => setHeader({ notes: e.target.value })} /></Field>
          </div>
        </Card>
      </div>

      <aside className="card h-fit p-5 xl:sticky xl:top-20">
        <p className="eyebrow">Resumen</p>
        {quotation && <p className="mt-1 font-serif text-2xl text-coffee">{quotation.folio}</p>}
        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between"><dt className="text-stone">Partidas</dt><dd>{lines.length}</dd></div>
          <div className="flex justify-between"><dt className="text-stone">Importe de productos (preliminar)</dt><dd className="num">{money(preliminary)}</dd></div>
          <div className="flex justify-between"><dt className="text-stone">IVA</dt><dd>{h.applyTax ? "16%" : "Sin IVA"}</dd></div>
          {quotation && !dirty && (
            <>
              <div className="flex justify-between"><dt className="text-stone">Descuentos</dt><dd className="num">−{money(quotation.lineDiscountsTotal + quotation.generalDiscountAmount)}</dd></div>
              {quotation.freightAmount + quotation.packagingAmount > 0 && <div className="flex justify-between"><dt className="text-stone">Flete y emplaye</dt><dd className="num">{money(quotation.freightAmount + quotation.packagingAmount)}</dd></div>}
              <div className="flex justify-between"><dt className="text-stone">Importe de IVA</dt><dd className="num">{money(quotation.taxAmount)}</dd></div>
              <div className="flex justify-between border-t border-line pt-2 text-base font-semibold text-coffee"><dt>Total</dt><dd className="num">{money(quotation.total)}</dd></div>
              <p className="text-xs text-stone">Vigencia: {date(quotation.validUntil)}</p>
            </>
          )}
        </dl>
        {dirty && <p className="mt-3 text-xs text-warning">Hay cambios sin guardar. Los descuentos, IVA y total se calculan al guardar.</p>}
        {error && <Alert tone="danger" className="mt-3">{error}</Alert>}
        <Button className="mt-5 w-full" size="lg" disabled={!customer || lines.length === 0} loading={save.isPending} onClick={() => { setError(null); save.mutate(); }}>
          {quotation ? "Guardar borrador" : "Guardar como borrador"}
        </Button>
        <p className="mt-2 text-center text-xs text-stone">Después podrás revisar la vista previa del PDF y emitirla.</p>
      </aside>

      {draft && <ItemConfigurator key={`${draft.productId}-${draft.editKey ?? "new"}`} draft={draft} applyTax={h.applyTax} onClose={() => setDraft(null)} onConfirm={confirmItem} />}
    </div>
  );
}
