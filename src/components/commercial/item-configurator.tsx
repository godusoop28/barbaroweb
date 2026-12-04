"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronDown, Lock, SlidersHorizontal } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { money, number } from "@/lib/format";
import { customPriceMode, dimensionLabel, pricingMode, unitName } from "@/lib/labels";
import type {
  Candidate, Configurator, ConfiguratorOption, CustomDimensionsRequest, CustomPriceMode, LineOverrides, PricingResponse, ProductDetail, Selection,
} from "@/types/api";
import { useAllMaterials } from "@/hooks/use-catalog";
import { cn, toNumberOrNull } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Alert, StatusBadge } from "@/components/ui/feedback";
import { Checkbox, CurrencyInput, Field, Input, Select } from "@/components/ui/field";
import { SearchInput } from "@/components/ui/data-table";
import { Modal } from "@/components/ui/overlay";
import { Thumb, thumbOf } from "@/components/catalog/media";
import { PriceBreakdown } from "@/components/catalog/price-breakdown";
import { useSession } from "@/providers/session";

export type ItemDraft = {
  productId: number; quantity: number; customDimensions: CustomDimensionsRequest | null; selections?: Selection[];
  freightAmount?: number | null; packagingAmount?: number | null; manualUnitPrice?: number | null; overrides?: LineOverrides | null; editKey?: string;
};

export type ConfiguredItem = {
  productId: number; quantity: number; customDimensions: CustomDimensionsRequest | null; selections: Selection[];
  freightAmount: number | null; packagingAmount: number | null; manualUnitPrice: number | null; overrides: LineOverrides | null;
  baseCode: string; categoryName?: string; imageUrl?: string; dimensionsText?: string; unitPrice: number; optionsText?: string;
};

const norm = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Ajuste avanzado de un material fijo en la partida (clave = material original). */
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

/**
 * Personalización de una partida. Dos secciones: mano de obra fija (bloqueada) y personalización (sólo las opciones
 * habilitadas en el producto). Cada cambio se recalcula en la API; la partida nunca modifica el producto.
 */
export function ItemConfigurator({ draft, onClose, onConfirm, applyTax }: {
  draft: ItemDraft; onClose: () => void; onConfirm: (item: ConfiguredItem) => void; applyTax: boolean;
}) {
  const { can } = useSession();
  const canManual = can("PRICING_MANAGE");
  const canCosts = can("COSTS_VIEW");
  const canSpecial = can("QUOTATIONS_DISCOUNT") || can("PRICING_MANAGE");
  const product = useQuery({ queryKey: ["product", draft.productId], queryFn: () => api<ProductDetail>(`/products/${draft.productId}`) });
  const config = useQuery({ queryKey: ["configurator", draft.productId], queryFn: () => api<Configurator>(`/pricing/configurator/${draft.productId}`) });
  const p = product.data;
  const c = config.data;
  const cd = p?.customDimensions;
  const refKey = ({ LENGTH: "length", WIDTH: "width", HEIGHT: "height", DIAMETER: "diameter" } as const)[cd?.referenceDimension ?? "LENGTH"];
  const initialMeasure = draft.customDimensions ? draft.customDimensions[refKey] : null;

  const [quantity, setQuantity] = React.useState(String(draft.quantity));
  const [useCustom, setUseCustom] = React.useState(!!draft.customDimensions);
  const [unit, setUnit] = React.useState(draft.customDimensions?.unit ?? "m");
  const [measure, setMeasure] = React.useState(initialMeasure != null ? String(initialMeasure) : "");
  const [choice, setChoice] = React.useState<Record<number, number>>(() => Object.fromEntries((draft.selections ?? []).map((s) => [s.optionId, s.materialId])));
  const [freight, setFreight] = React.useState(draft.freightAmount != null ? String(draft.freightAmount) : "");
  const [packaging, setPackaging] = React.useState(draft.packagingAmount != null ? String(draft.packagingAmount) : "");
  const [manual, setManual] = React.useState(draft.manualUnitPrice != null);
  const [manualPrice, setManualPrice] = React.useState(draft.manualUnitPrice != null ? String(draft.manualUnitPrice) : "");
  // Ajustes avanzados (sustitución de materiales fijos, presupuestos de la partida, precio especial o ajustado a la medida)
  const o0 = draft.overrides;
  const [showAdvanced, setShowAdvanced] = React.useState(!!o0);
  const [mats, setMats] = React.useState<Record<number, MatEdit>>(() => Object.fromEntries((o0?.materials ?? []).map((m) => [m.materialId, {
    replacementMaterialId: m.replacementMaterialId ? String(m.replacementMaterialId) : "", quantity: m.quantity != null ? String(m.quantity) : "" }])));
  const [itemAmounts, setItemAmounts] = React.useState<Record<number, string>>(() => Object.fromEntries((o0?.costItems ?? []).map((x) => [x.costItemId, String(x.amount)])));
  const [priceMode, setPriceMode] = React.useState<CustomPriceMode | "">(o0?.customPriceMode ?? "");
  const [special, setSpecial] = React.useState(o0?.specialUnitPrice != null ? String(o0.specialUnitPrice) : "");
  const allMaterials = useAllMaterials(showAdvanced);

  // Predeterminados de las opciones no elegidas aún
  React.useEffect(() => {
    if (!c) return;
    setChoice((cur) => {
      const next = { ...cur };
      c.options.forEach((o) => { if (next[o.id] == null && o.defaultMaterialId != null) next[o.id] = o.defaultMaterialId; });
      return next;
    });
  }, [c]);

  const selections: Selection[] = (c?.options ?? []).filter((o) => choice[o.id] != null).map((o) => ({ optionId: o.id, materialId: choice[o.id] }));
  const custom: CustomDimensionsRequest | null = useCustom && toNumberOrNull(measure) !== null ? { unit, [refKey]: toNumberOrNull(measure) } : null;
  const freightAmount = c?.freight.adjustable && freight !== "" ? toNumberOrNull(freight) : null;
  const packagingAmount = c?.packaging.adjustable && packaging !== "" ? toNumberOrNull(packaging) : null;
  const overrides = buildOverrides(mats, itemAmounts, priceMode === "PROPORTIONAL" || priceMode === "RECALCULATE" ? (custom ? priceMode : "") : priceMode, special);
  const body = JSON.stringify({ productId: draft.productId, quantity: Math.max(1, Number(quantity) || 1), applyTax, customDimensions: custom, selections, freightAmount, packagingAmount, overrides });
  const calc = useQuery({
    queryKey: ["calc", body], enabled: !!p && !!c && (!useCustom || !!custom), retry: false, placeholderData: (x) => x,
    queryFn: () => api<PricingResponse>("/pricing/calculate", { method: "POST", body: JSON.parse(body) }),
  });
  const r = calc.data;
  const missingRequired = (c?.options ?? []).filter((o) => o.required && choice[o.id] == null);
  const manualValue = manual && priceMode !== "SPECIAL" ? toNumberOrNull(manualPrice) : null;
  const unitPrice = manualValue ?? r?.unitPrice ?? 0;
  const canConfirm = !!p && !!r && r.valid && !calc.isFetching && missingRequired.length === 0 && (!manual || priceMode === "SPECIAL" || (manualValue ?? 0) > 0);

  const confirm = () => {
    if (!p || !r) return;
    onConfirm({
      productId: p.id, quantity: Math.max(1, Number(quantity) || 1), customDimensions: custom, selections, freightAmount, packagingAmount, manualUnitPrice: manualValue, overrides,
      baseCode: p.baseCode, categoryName: p.categoryName, imageUrl: p.images.find((i) => i.main)?.file.url ?? p.images[0]?.file.url,
      dimensionsText: custom ? r.customDimensions?.requestedDimensionsText ?? p.dimensionsText : p.dimensionsText, unitPrice,
      optionsText: r.options.filter((o) => o.materialName).map((o) => `${o.label}: ${o.materialName}${o.typeName ? ` · ${o.typeName}` : ""}`).join(" · ") || undefined,
    });
  };

  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={p ? `${p.baseCode} · ${p.categoryName}` : "Producto"} size="xl"
      description={c ? `${pricingMode[c.pricingMode]?.label ?? ""}${c.dimensionsText ? ` · ${c.dimensionsText}` : ""}` : undefined}
      footer={<>
        <div className="mr-auto text-left">
          <p className="text-xs text-stone">Precio unitario (sin IVA)</p>
          <p className="num text-lg font-semibold text-coffee">{r?.valid || manualValue ? money(unitPrice) : "—"}</p>
        </div>
        <Button variant="outline" onClick={onClose}>Cancelar</Button>
        <Button disabled={!canConfirm} onClick={confirm}>{draft.editKey ? "Actualizar partida" : "Agregar a cotización"}</Button>
      </>}>
      {!p || !c ? <p className="text-sm text-stone">{config.error ? (config.error as ApiError).message : "Cargando producto…"}</p> : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-5">
            <div className="grid grid-cols-[96px_minmax(0,1fr)] gap-4 sm:grid-cols-[140px_minmax(0,1fr)]">
              <Thumb url={thumbOf(c.image)} alt={p.baseCode} className="aspect-[4/3] w-full" rounded="rounded-xl" />
              <div className="flex flex-wrap items-end gap-3">
                <Field label="Cantidad" className="w-24"><Input type="number" min={1} value={quantity} onChange={(e) => setQuantity(e.target.value)} /></Field>
                <p className="text-xs text-stone">Fabricación: <span className="text-charcoal">{c.manufacturingTimeText ?? "—"}</span></p>
              </div>
            </div>

            <section aria-labelledby="fixed-labor" className="rounded-xl border border-line bg-ivory p-4">
              <h3 id="fixed-labor" className="mb-2 flex items-center gap-2 text-sm font-semibold"><Lock className="h-4 w-4 text-taupe" />Mano de obra fija</h3>
              {c.labor.length === 0 ? <p className="text-xs text-stone">Este producto no tiene mano de obra fija registrada.</p> : (
                <ul className="space-y-1 text-sm">
                  {c.labor.map((l, i) => (
                    <li key={i} className="flex justify-between gap-3">
                      <span>{l.label}{c.costsVisible && l.supplierName && <span className="text-xs text-stone"> · {l.supplierName}</span>}</span>
                      <span className="num text-stone">{l.pending ? <StatusBadge label="Pendiente" tone="warning" /> : c.costsVisible ? money(l.amount) : "Incluida"}</span>
                    </li>
                  ))}
                  {c.costsVisible && c.laborTotal != null && <li className="flex justify-between border-t border-line pt-1 font-medium"><span>Total mano de obra</span><span className="num">{money(c.laborTotal)}</span></li>}
                </ul>
              )}
              <p className="mt-2 text-xs text-stone">No se modifica al personalizar. Para cambiarla, edita la ficha del producto.</p>
            </section>

            <section aria-labelledby="customization" className="space-y-4">
              <h3 id="customization" className="text-sm font-semibold">Personalización</h3>
              {c.options.length === 0 && <p className="text-xs text-stone">Este producto no tiene opciones personalizables.</p>}
              {c.options.map((o) => (
                <OptionSelector key={o.id} option={o} selected={choice[o.id]} costsVisible={c.costsVisible}
                  onSelect={(materialId) => setChoice((x) => ({ ...x, [o.id]: materialId }))} />
              ))}

              {cd?.enabled && (
                <div className="space-y-3 rounded-xl border border-line bg-white p-4">
                  <Checkbox label="Medida especial" description={`${dimensionLabel[cd.referenceDimension ?? "LENGTH"]} original: ${number(cd.originalMeasure)} ${p.dimensionUnit}`} checked={useCustom} onChange={(e) => setUseCustom(e.target.checked)} />
                  {useCustom && (
                    <div className="grid grid-cols-[1fr_auto] gap-3">
                      <Field label={`${dimensionLabel[cd.referenceDimension ?? "LENGTH"]} solicitado`}><Input type="number" step="0.01" min={0} value={measure} onChange={(e) => setMeasure(e.target.value)} placeholder="2.70" /></Field>
                      <Field label="Unidad"><Select value={unit} onChange={(e) => setUnit(e.target.value)}><option value="m">m</option><option value="cm">cm</option><option value="mm">mm</option><option value="in">in</option></Select></Field>
                    </div>
                  )}
                </div>
              )}

              {(c.freight.amount != null || c.packaging.amount != null || c.freight.adjustable || c.packaging.adjustable) && (
                <div className="grid gap-3 rounded-xl border border-line bg-white p-4 sm:grid-cols-2">
                  {(["freight", "packaging"] as const).map((k) => {
                    const info = c[k];
                    const label = k === "freight" ? "Flete" : "Emplaye";
                    if (!info.adjustable && (info.amount == null || info.amount === 0)) return null;
                    return (
                      <Field key={k} label={label} hint={info.description}>
                        {info.adjustable
                          ? <CurrencyInput value={k === "freight" ? freight : packaging} placeholder={info.productAmount != null ? String(info.productAmount) : ""}
                              onChange={(e) => (k === "freight" ? setFreight(e.target.value) : setPackaging(e.target.value))} aria-label={`${label} de la partida`} />
                          : <div className="flex h-10 items-center gap-1.5 rounded-lg border border-line bg-ivory px-3 text-sm text-stone"><Lock className="h-3.5 w-3.5" />{info.amount != null ? money(info.amount) : "Incluido"}</div>}
                      </Field>
                    );
                  })}
                </div>
              )}

              {(p.materials.length > 0 || (canCosts && (r?.costItems?.length ?? 0) > 0) || canSpecial || (p.priceMethod === "MANUAL" && custom)) && (
                <div className="rounded-xl border border-line bg-white">
                  <button type="button" className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-sm" onClick={() => setShowAdvanced((x) => !x)} aria-expanded={showAdvanced}>
                    <span className="inline-flex items-center gap-2 font-medium text-coffee"><SlidersHorizontal className="h-4 w-4" />Ajustes avanzados</span>
                    <span className="inline-flex items-center gap-1 text-xs text-stone">{overrides ? "Con ajustes" : "Materiales fijos, presupuestos o precio especial"}<ChevronDown className={cn("h-4 w-4 transition", showAdvanced && "rotate-180")} /></span>
                  </button>
                  {showAdvanced && (
                    <div className="space-y-4 border-t border-line px-4 py-4">
                      <p className="text-xs text-stone">Aplican sólo a esta partida: el producto y su ficha no se modifican.</p>
                      {p.materials.length > 0 && (
                        <div className="space-y-2">
                          <p className="eyebrow">Materiales fijos</p>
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
                          {r!.costItems!.map((x) => (
                            <div key={x.id} className="grid items-center gap-2 sm:grid-cols-[minmax(0,1fr)_160px]">
                              <span className="text-sm">{x.concept}{x.supplierName && <span className="text-xs text-stone"> · {x.supplierName}</span>}
                                {!x.overridden && x.amount != null && <span className="block text-xs text-stone">Estimado: {money(x.amount)}</span>}</span>
                              <CurrencyInput value={itemAmounts[x.id] ?? ""} placeholder="Nuevo importe" onChange={(ev) => setItemAmounts((cur) => ({ ...cur, [x.id]: ev.target.value }))} />
                            </div>
                          ))}
                        </div>
                      )}
                      {(canSpecial || (p.priceMethod === "MANUAL" && custom)) && (
                        <div className="grid gap-3 sm:grid-cols-2">
                          <Field label="Precio de la partida" hint={priceMode ? customPriceMode[priceMode]?.help : undefined}>
                            <Select value={priceMode} onChange={(ev) => setPriceMode(ev.target.value as CustomPriceMode | "")}>
                              <option value="">{p.priceMethod === "MANUAL" ? "Precio establecido del producto" : "Precio del producto"}</option>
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
              )}

              {canManual && priceMode !== "SPECIAL" && (
                <div className="space-y-2 rounded-xl border border-line bg-white p-4">
                  <Checkbox label="Precio manual" description="Sustituye el precio calculado sólo en esta partida. Los costos pendientes siguen bloqueando." checked={manual} onChange={(e) => setManual(e.target.checked)} />
                  {manual && <Field label="Precio unitario manual (sin IVA)" className="sm:w-60"><CurrencyInput value={manualPrice} onChange={(e) => setManualPrice(e.target.value)} /></Field>}
                </div>
              )}
            </section>
          </div>

          <aside className="space-y-3 lg:sticky lg:top-0 lg:self-start">
            {missingRequired.length > 0 && <Alert tone="info">Selecciona {missingRequired.map((o) => o.label.toLowerCase()).join(" y ")} para calcular.</Alert>}
            {calc.error && <Alert tone="danger">{(calc.error as ApiError).message}</Alert>}
            {r && !r.valid && <Alert tone="warning" title="No se puede cotizar"><ul className="list-disc pl-5">{r.errors.map((e, i) => <li key={i}>{e.message}</li>)}</ul></Alert>}
            {r?.valid && (
              <div className={cn("rounded-xl border border-line bg-white p-4", calc.isFetching && "opacity-60")}>
                {r.options.filter((o) => o.materialName).length > 0 && (
                  <ul className="mb-3 space-y-1 text-sm">
                    {r.options.filter((o) => o.materialName).map((o) => (
                      <li key={o.optionId} className="flex justify-between gap-2">
                        <span className="min-w-0">{o.label}: <b className="font-medium">{o.materialName}</b>{o.quantity != null && <span className="block text-xs text-stone">{number(o.quantity)} {unitName[o.unitCode ?? ""] ?? o.unitCode}{o.unitPrice != null && ` × ${money(o.unitPrice)}`}</span>}</span>
                        {o.amount != null && <span className="num shrink-0 text-stone">{money(o.amount)}</span>}
                      </li>
                    ))}
                  </ul>
                )}
                {r.personalizationAdjustment != null && r.personalizationAdjustment !== 0 && (
                  <p className="mb-2 text-xs text-stone">Ajuste por personalización sobre el precio base: <span className="num font-medium text-charcoal">{r.personalizationAdjustment > 0 ? "+" : ""}{money(r.personalizationAdjustment)}</span></p>
                )}
                <PriceBreakdown result={r} compact />
                {manualValue != null && <p className="mt-2 text-xs text-warning">Se guardará con precio manual de {money(manualValue)}.</p>}
              </div>
            )}
          </aside>
        </div>
      )}
    </Modal>
  );
}

/** Selector de material de una opción: búsqueda por nombre, filtro por clasificación, fotografía e importes. */
function OptionSelector({ option, selected, onSelect, costsVisible }: { option: ConfiguratorOption; selected?: number; onSelect: (id: number) => void; costsVisible: boolean }) {
  const [q, setQ] = React.useState("");
  const [type, setType] = React.useState<string>("");
  const typeNames = [...new Set(option.candidates.map((x) => x.typeName ?? "Otros"))];
  const visible = option.candidates.filter((x) => (!type || (x.typeName ?? "Otros") === type) && (!q || norm(x.name).includes(norm(q))));
  const current = option.candidates.find((x) => x.materialId === selected);
  const groups = new Map<string, Candidate[]>();
  visible.forEach((x) => { const k = x.typeName ?? "Otros"; groups.set(k, [...(groups.get(k) ?? []), x]); });
  return (
    <div className="rounded-xl border border-line bg-white">
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">{option.label}{option.required && <span className="text-danger"> *</span>}</p>
          <p className="text-xs text-stone">
            {option.pricing === "CONSUMPTION" && option.quantity != null ? `Consumo: ${number(option.quantity)} ${unitName[option.unitCode ?? ""] ?? option.unitCode ?? ""}` : "Importe según el material, para este mueble"}
            {current && <> · Elegida: <b className="text-charcoal">{current.name}</b></>}
          </p>
        </div>
        {option.candidates.length > 6 && <SearchInput value={q} onChange={setQ} placeholder="Buscar por nombre" className="w-full sm:w-52" />}
      </div>
      {typeNames.length > 1 && (
        <div className="flex flex-wrap gap-1.5 px-4 pt-3" role="group" aria-label={`Clasificación de ${option.label}`}>
          {["", ...typeNames].map((t) => (
            <button key={t || "all"} type="button" onClick={() => setType(t)}
              className={cn("rounded-full border px-3 py-1 text-xs", type === t ? "border-coffee bg-coffee text-ivory" : "border-line bg-ivory hover:bg-sand/40")}>
              {t || `Todas (${option.candidates.length})`}
            </button>
          ))}
        </div>
      )}
      <div className="max-h-[360px] overflow-y-auto p-3">
        {option.candidates.length === 0 && <p className="p-2 text-sm text-stone">No hay materiales compatibles configurados para esta opción.</p>}
        {option.candidates.length > 0 && visible.length === 0 && <p className="p-2 text-sm text-stone">No hay materiales que coincidan.</p>}
        {[...groups.entries()].map(([g, list]) => (
          <div key={g} className="mb-3 last:mb-0">
            {groups.size > 1 && <p className="eyebrow mb-2 px-1">{g}</p>}
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
              {list.map((x) => {
                const active = x.materialId === selected;
                return (
                  <li key={x.materialId}>
                    <button type="button" disabled={x.pending} onClick={() => onSelect(x.materialId)} aria-pressed={active}
                      title={x.pending ? x.pendingReason : undefined}
                      className={cn("relative flex h-full w-full flex-col overflow-hidden rounded-xl border text-left transition",
                        active ? "border-coffee ring-2 ring-coffee" : "border-line hover:border-taupe", x.pending && "cursor-not-allowed opacity-50")}>
                      <Thumb url={thumbOf(x.image)} alt={x.name} className="aspect-[4/3] w-full" rounded="rounded-none" />
                      {active && <span className="absolute right-1.5 top-1.5 rounded-full bg-coffee p-1 text-ivory"><Check className="h-3 w-3" /></span>}
                      <span className="flex flex-1 flex-col gap-0.5 p-2 text-xs">
                        <span className="line-clamp-2 text-[13px] font-medium text-charcoal">{x.name}</span>
                        <span className="text-stone">{x.typeName}{x.isDefault && " · predeterminada"}</span>
                        {costsVisible && x.unitPrice != null && option.pricing === "CONSUMPTION" && <span className="num text-stone">{money(x.unitPrice)} / {x.unitCode}</span>}
                        {costsVisible && x.amount != null && <span className="num text-stone">Importe: {money(x.amount)}</span>}
                        {x.pending ? <span className="text-warning">{x.pendingReason ?? "Precio pendiente"}</span>
                          : x.priceDelta != null && <span className={cn("num font-medium", x.priceDelta > 0 ? "text-coffee" : x.priceDelta < 0 ? "text-success" : "text-stone")}>
                            {x.priceDelta === 0 ? "Sin cambio de precio" : `${x.priceDelta > 0 ? "+" : "−"}${money(Math.abs(x.priceDelta))}`}</span>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
