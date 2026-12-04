"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PackageSearch, Pencil, Ruler, SlidersHorizontal, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { date, money, number } from "@/lib/format";
import { customPriceMode, dimensionLabel, priceSource } from "@/lib/labels";
import type { CustomDimensionsRequest, CustomPriceMode, LineOverrides, Page, PricingResponse, ProductDetail, ProductListItem, QuotationDetail } from "@/types/api";
import { PENDING_ITEM_KEY } from "@/lib/constants";
import { toNumberOrNull } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Alert, Card, StatusBadge } from "@/components/ui/feedback";
import { Checkbox, CurrencyInput, Field, Input, PercentageInput, Select, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/overlay";
import { Thumb } from "@/components/catalog/media";
import { PriceBreakdown } from "@/components/catalog/price-breakdown";
import { useAllMaterials, useCommercial } from "@/hooks/use-catalog";
import { useSession } from "@/providers/session";
import { CustomerSelector, type CustomerRefValue } from "./customer-selector";

/** Partida en edición. Los importes definitivos los calcula y guarda la API. */
type Line = {
  key: string; id?: number; productId: number; quantity: number; discountType: "" | "PERCENT" | "AMOUNT"; discountValue: string;
  customDimensions: CustomDimensionsRequest | null; baseCode: string; categoryName?: string; imageUrl?: string; dimensionsText?: string; unitPrice: number;
  overrides: LineOverrides | null; customized: boolean;
};
type Draft = { productId: number; quantity: number; customDimensions: CustomDimensionsRequest | null; overrides?: LineOverrides | null; editKey?: string };

/** Personalización de la partida en edición (claves = material original / concepto). */
type MatEdit = { replacementMaterialId: string; quantity: string };

function buildOverrides(mats: Record<number, MatEdit>, items: Record<number, string>, mode: CustomPriceMode | "", special: string): LineOverrides | null {
  const materials = Object.entries(mats)
    .map(([id, m]) => ({ materialId: Number(id), replacementMaterialId: m.replacementMaterialId ? Number(m.replacementMaterialId) : null, quantity: toNumberOrNull(m.quantity) }))
    .filter((m) => m.replacementMaterialId || m.quantity);
  const costItems = Object.entries(items).filter(([, a]) => toNumberOrNull(a) !== null).map(([id, a]) => ({ costItemId: Number(id), amount: toNumberOrNull(a)! }));
  const o: LineOverrides = {
    materials: materials.length ? materials : null, costItems: costItems.length ? costItems : null,
    customPriceMode: mode || null, specialUnitPrice: mode === "SPECIAL" ? toNumberOrNull(special) : null,
  };
  return o.materials || o.costItems || o.customPriceMode ? o : null;
}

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
function ItemModal({ draft, onClose, onConfirm, applyTax }: { draft: Draft; onClose: () => void; onConfirm: (line: Omit<Line, "key" | "discountType" | "discountValue">) => void; applyTax: boolean }) {
  const product = useQuery({ queryKey: ["product", draft.productId], queryFn: () => api<ProductDetail>(`/products/${draft.productId}`) });
  const p = product.data;
  const cd = p?.customDimensions;
  const refKey = ({ LENGTH: "length", WIDTH: "width", HEIGHT: "height", DIAMETER: "diameter" } as const)[cd?.referenceDimension ?? "LENGTH"];
  const initialMeasure = draft.customDimensions ? draft.customDimensions[refKey] : null;
  const [quantity, setQuantity] = React.useState(String(draft.quantity));
  const [useCustom, setUseCustom] = React.useState(!!draft.customDimensions);
  const [unit, setUnit] = React.useState(draft.customDimensions?.unit ?? "m");
  const [measure, setMeasure] = React.useState(initialMeasure != null ? String(initialMeasure) : "");
  const { can } = useSession();
  const canCosts = can("COSTS_VIEW");
  const canSpecial = can("QUOTATIONS_DISCOUNT") || can("PRICING_MANAGE");
  const o = draft.overrides;
  const [showCustomize, setShowCustomize] = React.useState(!!o);
  const [mats, setMats] = React.useState<Record<number, MatEdit>>(() => Object.fromEntries((o?.materials ?? []).map((m) => [m.materialId, {
    replacementMaterialId: m.replacementMaterialId ? String(m.replacementMaterialId) : "", quantity: m.quantity != null ? String(m.quantity) : "" }])));
  const [itemAmounts, setItemAmounts] = React.useState<Record<number, string>>(() => Object.fromEntries((o?.costItems ?? []).map((c) => [c.costItemId, String(c.amount)])));
  const [priceMode, setPriceMode] = React.useState<CustomPriceMode | "">(o?.customPriceMode ?? "");
  const [special, setSpecial] = React.useState(o?.specialUnitPrice != null ? String(o.specialUnitPrice) : "");
  const allMaterials = useAllMaterials(showCustomize);
  const custom: CustomDimensionsRequest | null = useCustom && toNumberOrNull(measure) !== null ? { unit, [refKey]: toNumberOrNull(measure) } : null;
  const overrides = buildOverrides(mats, itemAmounts, priceMode === "PROPORTIONAL" || priceMode === "RECALCULATE" ? (custom ? priceMode : "") : priceMode, special);
  const body = JSON.stringify({ productId: draft.productId, quantity: Math.max(1, Number(quantity) || 1), applyTax, customDimensions: custom, overrides });
  const calc = useQuery({
    queryKey: ["calc", body], enabled: !!p && (!useCustom || !!custom), retry: false, placeholderData: (x) => x,
    queryFn: () => api<PricingResponse>("/pricing/calculate", { method: "POST", body: JSON.parse(body) }),
  });
  const r = calc.data;
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={p ? `${p.baseCode} · ${p.categoryName}` : "Producto"} size="lg"
      footer={<>
        <Button variant="outline" onClick={onClose}>Cancelar</Button>
        <Button disabled={!p || !r?.valid || calc.isFetching} onClick={() => p && r && onConfirm({
          id: undefined, productId: p.id, quantity: Math.max(1, Number(quantity) || 1), customDimensions: custom, baseCode: p.baseCode, categoryName: p.categoryName,
          imageUrl: p.images.find((i) => i.main)?.file.url ?? p.images[0]?.file.url, dimensionsText: custom ? r.customDimensions?.requestedDimensionsText ?? p.dimensionsText : p.dimensionsText,
          unitPrice: r.unitPrice, overrides, customized: !!overrides,
        })}>{draft.editKey ? "Actualizar partida" : "Agregar a cotización"}</Button>
      </>}>
      {!p ? <p className="text-sm text-stone">Cargando producto…</p> : (
        <div className="grid gap-5 md:grid-cols-[220px_minmax(0,1fr)]">
          <div className="space-y-3">
            <Thumb url={p.images.find((i) => i.main)?.file.url ?? p.images[0]?.file.url} alt={p.baseCode} className="aspect-[4/3] w-full" rounded="rounded-xl" />
            <dl className="space-y-1 text-xs text-stone">
              <div>Medidas: <span className="text-charcoal">{p.dimensionsText ?? "—"}</span></div>
              <div>Fabricación: <span className="text-charcoal">{p.manufacturingTimeText ?? "—"}</span></div>
              <div>Materiales: <span className="text-charcoal">{p.materials.map((m) => m.name).join(", ") || "—"}</span></div>
            </dl>
          </div>
          <div className="space-y-4">
            <Field label="Cantidad" className="w-32"><Input type="number" min={1} value={quantity} onChange={(e) => setQuantity(e.target.value)} /></Field>
            {cd?.enabled ? (
              <div className="space-y-3 rounded-xl border border-line bg-ivory p-4">
                <Checkbox label="Medida especial" description={`${dimensionLabel[cd.referenceDimension ?? "LENGTH"]} original: ${number(cd.originalMeasure)} ${p.dimensionUnit}`} checked={useCustom} onChange={(e) => setUseCustom(e.target.checked)} />
                {useCustom && (
                  <div className="grid grid-cols-[1fr_auto] gap-3">
                    <Field label={`${dimensionLabel[cd.referenceDimension ?? "LENGTH"]} solicitado`}><Input type="number" step="0.01" min={0} value={measure} onChange={(e) => setMeasure(e.target.value)} placeholder="2.70" autoFocus /></Field>
                    <Field label="Unidad"><Select value={unit} onChange={(e) => setUnit(e.target.value)}><option value="m">m</option><option value="cm">cm</option><option value="mm">mm</option><option value="in">in</option></Select></Field>
                  </div>
                )}
              </div>
            ) : <p className="text-xs text-stone">Este producto se cotiza sólo en sus medidas originales.</p>}
            <div className="rounded-xl border border-line bg-white">
              <button type="button" className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-sm" onClick={() => setShowCustomize((x) => !x)}>
                <span className="inline-flex items-center gap-2 font-medium text-coffee"><SlidersHorizontal className="h-4 w-4" />Personalizar esta partida</span>
                <span className="text-xs text-stone">{overrides ? "Personalizada" : "Tela, consumo, presupuestos o precio"}</span>
              </button>
              {showCustomize && (
                <div className="space-y-4 border-t border-line px-4 py-4">
                  <p className="text-xs text-stone">Los cambios aplican sólo a esta partida: el producto y su ficha no se modifican.</p>
                  {p.materials.length > 0 && (
                    <div className="space-y-2">
                      <p className="eyebrow">Materiales</p>
                      {p.materials.map((m) => {
                        const e = mats[m.materialId] ?? { replacementMaterialId: "", quantity: "" };
                        const alternatives = (allMaterials.data ?? []).filter((x) => x.materialTypeId === m.materialTypeId && x.id !== m.materialId);
                        const est = r?.materials?.find((x) => x.materialId === (e.replacementMaterialId ? Number(e.replacementMaterialId) : m.materialId));
                        const upd = (patch: Partial<MatEdit>) => setMats((cur) => ({ ...cur, [m.materialId]: { ...e, ...patch } }));
                        return (
                          <div key={m.materialId} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_110px]">
                            <div className="min-w-0 text-sm"><span className="block truncate">{m.name}</span><span className="text-xs text-stone">{m.materialTypeName}</span></div>
                            <Select value={e.replacementMaterialId} onChange={(ev) => upd({ replacementMaterialId: ev.target.value })} aria-label={`Sustituir ${m.name}`}>
                              <option value="">Sin cambio</option>
                              {alternatives.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                            </Select>
                            <Input type="number" min={0.0001} step="0.0001" value={e.quantity} aria-label={`Consumo de ${m.name}`}
                              placeholder={est?.quantity != null ? `${number(est.quantity)} ${m.unitCode}` : m.quantity != null ? `${number(m.quantity)} ${m.unitCode}` : "Consumo"}
                              onChange={(ev) => upd({ quantity: ev.target.value })} />
                          </div>
                        );
                      })}
                      <p className="text-xs text-stone">Sustituir reemplaza el costo del material original (no se suman ambos). El consumo vacío usa la estimación.</p>
                    </div>
                  )}
                  {canCosts && (r?.costItems?.length ?? 0) > 0 && (
                    <div className="space-y-2">
                      <p className="eyebrow">Presupuestos para esta partida</p>
                      {r!.costItems!.map((c) => (
                        <div key={c.id} className="grid items-center gap-2 sm:grid-cols-[minmax(0,1fr)_160px]">
                          <span className="text-sm">{c.concept}{c.supplierName && <span className="text-xs text-stone"> · {c.supplierName}</span>}
                            {!c.overridden && c.amount != null && <span className="block text-xs text-stone">Estimado: {money(c.amount)}</span>}</span>
                          <CurrencyInput value={itemAmounts[c.id] ?? ""} placeholder="Nuevo importe" onChange={(ev) => setItemAmounts((cur) => ({ ...cur, [c.id]: ev.target.value }))} />
                        </div>
                      ))}
                    </div>
                  )}
                  {(canSpecial || (p.priceMethod === "MANUAL" && custom)) && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="Precio de la partida" hint={priceMode ? customPriceMode[priceMode]?.help : undefined}>
                        <Select value={priceMode} onChange={(ev) => setPriceMode(ev.target.value as CustomPriceMode | "")}>
                          <option value="">{p.priceMethod === "MANUAL" ? "Precio establecido del producto" : "Precio automático"}</option>
                          {Object.entries(customPriceMode).filter(([key]) => (key === "SPECIAL" ? canSpecial : p.priceMethod === "MANUAL" && !!custom))
                            .map(([key, m]) => <option key={key} value={key}>{m.label}</option>)}
                        </Select>
                      </Field>
                      {priceMode === "SPECIAL" && <Field label="Precio especial (sin IVA)"><CurrencyInput value={special} onChange={(ev) => setSpecial(ev.target.value)} /></Field>}
                    </div>
                  )}
                </div>
              )}
            </div>
            {calc.error && <Alert tone="danger">{(calc.error as ApiError).message}</Alert>}
            {r && !r.valid && <Alert tone="warning" title="No se puede cotizar"><ul className="list-disc pl-5">{r.errors.map((e, i) => <li key={i}>{e.message}</li>)}</ul></Alert>}
            {r?.valid && <PriceBreakdown result={r} compact />}
          </div>
        </div>
      )}
    </Modal>
  );
}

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
    overrides: i.overrides ?? null, customized: !!i.overrides || (!!i.priceSource && i.priceSource !== "SUGGESTED" && i.priceSource !== "MANUAL"),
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
        if (p?.productId) setDraft({ productId: p.productId, quantity: p.quantity ?? 1, customDimensions: p.customDimensions ?? null, overrides: p.overrides ?? null });
      } catch { /* ignorar */ }
    }
  }, [quotation]);

  const confirmItem = (line: Omit<Line, "key" | "discountType" | "discountValue">) => {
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
          discountValue: toNumberOrNull(l.discountValue), customDimensions: l.customDimensions, description: null, overrides: l.overrides })),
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

        <Card title="2. Productos" description="Busca el mueble por código, indica la cantidad y, si aplica, la medida especial.">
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
                      <div className="mt-1 flex flex-wrap gap-3">
                        {l.customDimensions && <p className="inline-flex items-center gap-1 text-xs text-taupe"><Ruler className="h-3.5 w-3.5" />Medida especial</p>}
                        {l.overrides && <p className="inline-flex items-center gap-1 text-xs text-taupe"><SlidersHorizontal className="h-3.5 w-3.5" />Personalizada
                          {l.overrides.customPriceMode && ` · ${priceSource[l.overrides.customPriceMode === "SPECIAL" ? "SPECIAL" : l.overrides.customPriceMode === "PROPORTIONAL" ? "CUSTOM_PROPORTIONAL" : "CUSTOM_RECALCULATED"]}`}</p>}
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
                        <Button variant="ghost" size="icon" aria-label="Cambiar cantidad, medida o personalización" onClick={() => setDraft({ productId: l.productId, quantity: l.quantity, customDimensions: l.customDimensions, overrides: l.overrides, editKey: l.key })}><Pencil className="h-4 w-4" /></Button>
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

        <Card title="3. Condiciones" description="El flete y el embalaje se toman de la configuración de cada producto.">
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
              {quotation.freightAmount + quotation.packagingAmount > 0 && <div className="flex justify-between"><dt className="text-stone">Flete y embalaje</dt><dd className="num">{money(quotation.freightAmount + quotation.packagingAmount)}</dd></div>}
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

      {draft && <ItemModal key={`${draft.productId}-${draft.editKey ?? "new"}`} draft={draft} applyTax={h.applyTax} onClose={() => setDraft(null)} onConfirm={confirmItem} />}
    </div>
  );
}
