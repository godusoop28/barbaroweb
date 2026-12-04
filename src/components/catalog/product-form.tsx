"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import type { CompositionPreview, CostBasis, Material, PricingMode, ProductDetail, Scaling } from "@/types/api";
import { adjustmentMethod, chargeMode, costBasisLabel, dimensionLabel, markupStrategy, pricingMode as pricingModeLabel, priceStatus, referenceSource, scalingLabel, timeUnit, unitName } from "@/lib/labels";
import { money, number } from "@/lib/format";
import { cn, toNumberOrNull } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Alert, Card, StatusBadge } from "@/components/ui/feedback";
import { Checkbox, CurrencyInput, Field, Input, PercentageInput, Select, Textarea } from "@/components/ui/field";
import { SearchInput } from "@/components/ui/data-table";
import { useAllMaterials, useAllSuppliers, useCategories, useMaterialTypes } from "@/hooks/use-catalog";
import { useSession } from "@/providers/session";
import { PhotoManager, Thumb, thumbOf, type PhotoItem } from "./media";
import { LaborEditor, OptionsEditor, rowKey, type LaborRow, type OptionRow } from "./product-config-editors";

const s = (v?: number | null) => (v === undefined || v === null ? "" : String(v));
/** PER_PRODUCT: el carpintero da un precio por este mueble (no se calcula por cantidad). */
type Selected = { quantity: string; scaling: Scaling; costBasis: CostBasis; productCost: string };

type FormState = {
  baseCode: string; categoryId: string; active: boolean;
  timeValue: string; timeMax: string; timeUnit: string; internalNotes: string;
  dimensionUnit: string; length: string; width: string; height: string; diameter: string; specialDimensions: string;
  markupStrategy: string; markupPercent: string; packagingCost: string; packagingMode: string; freightCost: string; freightMode: string;
  freightAdjustable: boolean; packagingAdjustable: boolean; pricingMode: PricingMode; basePrice: string;
  customEnabled: boolean; referenceDimension: string; adjustmentMethod: string; referenceCostSource: string; supplierReferenceCost: string; customMin: string; customMax: string;
};

function initial(p?: ProductDetail): FormState {
  const c = p?.customDimensions;
  return {
    baseCode: p?.baseCode ?? "", categoryId: p ? String(p.categoryId) : "", active: p?.active ?? true,
    timeValue: s(p?.manufacturingTimeValue), timeMax: s(p?.manufacturingTimeMax), timeUnit: p?.manufacturingTimeUnit ?? "WEEKS", internalNotes: p?.internalNotes ?? "",
    dimensionUnit: p?.dimensionUnit ?? "cm", length: s(p?.length), width: s(p?.width), height: s(p?.height), diameter: s(p?.diameter), specialDimensions: p?.specialDimensions ?? "",
    markupStrategy: p?.markupStrategy ?? "", markupPercent: s(p?.markupPercent), packagingCost: s(p?.packagingCost), packagingMode: p?.packagingMode ?? "IN_COST",
    freightCost: s(p?.freightCost), freightMode: p?.freightMode ?? "IN_COST", freightAdjustable: p?.freightAdjustable ?? false, packagingAdjustable: p?.packagingAdjustable ?? false,
    pricingMode: p?.pricingMode ?? "COST_PLUS", basePrice: s(p?.basePrice),
    customEnabled: c?.enabled ?? false, referenceDimension: c?.referenceDimension ?? "LENGTH", adjustmentMethod: c?.adjustmentMethod ?? "PROPORTIONAL",
    referenceCostSource: c?.referenceCostSource ?? "MATERIALS", supplierReferenceCost: s(c?.supplierReferenceCost), customMin: s(c?.minMeasure), customMax: s(c?.maxMeasure),
  };
}

function initialLabor(p?: ProductDetail): LaborRow[] {
  return (p?.labor ?? []).map((l) => ({ key: rowKey(), concept: l.concept, label: l.concept === "OTHER" ? l.label : "", amount: s(l.amount),
    supplierId: l.supplierId ? String(l.supplierId) : "", notes: l.notes ?? "", pending: l.pending }));
}

function initialOptions(p?: ProductDetail): OptionRow[] {
  return (p?.options ?? []).map((o) => ({
    key: rowKey(), id: o.id, kind: o.kind, label: o.label, pricing: o.pricing, quantity: s(o.quantity), scaling: o.scaling, typeIds: o.typeIds,
    restrict: o.pricing === "CONSUMPTION" && o.materials.length > 0, materials: o.materials.map((m) => ({ materialId: m.materialId, productCost: s(m.productCost) })),
    defaultMaterialId: o.defaultMaterialId ? String(o.defaultMaterialId) : "", required: o.required,
  }));
}

function useDebounced<T>(value: T, ms = 400): T {
  const [v, setV] = React.useState(value);
  React.useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

export function ProductForm({ product }: { product?: ProductDetail }) {
  const router = useRouter();
  const qc = useQueryClient();
  const { can } = useSession();
  const canPrice = can("PRICING_MANAGE");
  const canSeeCosts = can("COSTS_VIEW");
  const categories = useCategories(true);
  const materials = useAllMaterials();
  const types = useMaterialTypes();
  const suppliers = useAllSuppliers();
  const [v, setV] = React.useState<FormState>(() => initial(product));
  const [labor, setLabor] = React.useState<LaborRow[]>(() => initialLabor(product));
  const [options, setOptions] = React.useState<OptionRow[]>(() => initialOptions(product));
  const [photos, setPhotos] = React.useState<PhotoItem[]>(() => (product?.images ?? []).map((i) => ({ fileId: i.file.id, url: i.file.url, thumbUrl: i.file.thumbUrl, main: i.main })));
  const [selected, setSelected] = React.useState<Record<number, Selected>>(() =>
    Object.fromEntries((product?.materials ?? []).map((m) => [m.materialId, {
      quantity: m.quantity != null ? String(m.quantity) : "1", scaling: m.scaling, costBasis: m.costBasis ?? "PER_UNIT",
      productCost: m.productCost != null ? String(m.productCost) : "",
    }])));
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [dirty, setDirty] = React.useState(false);
  const set = <K extends keyof FormState>(k: K, value: FormState[K]) => { setV((x) => ({ ...x, [k]: value })); setDirty(true); };
  const touch = <T,>(fn: (x: T) => void) => (x: T) => { fn(x); setDirty(true); };

  React.useEffect(() => {
    if (product || !v.categoryId) return;
    api<{ code: string }>("/products/next-code", { query: { categoryId: v.categoryId } }).then((r) => setV((x) => ({ ...x, baseCode: r.code }))).catch(() => undefined);
  }, [v.categoryId, product]);

  React.useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const allMaterials = materials.data ?? [];
  const optionTypeIds = new Set(options.flatMap((o) => o.typeIds));
  const optionMaterialIds = new Set(options.flatMap((o) => o.materials.map((m) => m.materialId)));
  /** Los materiales personalizables no se ofrecen como fijos (se sumarían dos veces). */
  const fixedCandidates = allMaterials.filter((m) => (!optionTypeIds.has(m.materialTypeId) && !optionMaterialIds.has(m.id)) || selected[m.id]);

  const composition = Object.entries(selected).map(([id, x]) => x.costBasis === "PER_PRODUCT"
    ? { materialId: Number(id), quantity: null, scaling: x.scaling, costBasis: x.costBasis, productCost: toNumberOrNull(x.productCost) }
    : { materialId: Number(id), quantity: toNumberOrNull(x.quantity), scaling: x.scaling, costBasis: x.costBasis, productCost: null });
  const laborBody = labor.map((l) => ({ concept: l.concept, label: l.concept === "OTHER" ? l.label || null : null, amount: canPrice ? toNumberOrNull(l.amount) : null,
    supplierId: l.supplierId ? Number(l.supplierId) : null, notes: l.notes || null }));
  const optionsBody = options.map((o) => {
    const explicit = o.restrict || o.pricing === "PER_PRODUCT";
    return {
      id: o.id ?? null, kind: o.kind, label: o.label || null, pricing: o.pricing, quantity: o.pricing === "CONSUMPTION" ? toNumberOrNull(o.quantity) : null,
      scaling: o.scaling, typeIds: o.typeIds, materials: explicit ? o.materials.map((m) => ({ materialId: m.materialId, productCost: o.pricing === "PER_PRODUCT" && canPrice ? toNumberOrNull(m.productCost) : null })) : [],
      defaultMaterialId: o.defaultMaterialId ? Number(o.defaultMaterialId) : null, required: o.required,
    };
  });

  const previewBody = useDebounced(JSON.stringify({
    productId: product?.id ?? null, materials: composition.filter((c) => c.costBasis === "PER_PRODUCT" || (c.quantity && c.quantity > 0)),
    packagingCost: toNumberOrNull(v.packagingCost), packagingMode: v.packagingMode, freightCost: toNumberOrNull(v.freightCost), freightMode: v.freightMode,
    markupStrategy: v.markupStrategy || null, markupPercent: toNumberOrNull(v.markupPercent),
    labor: labor.map((l) => ({ concept: l.concept, label: l.label || null, amount: toNumberOrNull(l.amount) })),
    options: options.map((o) => ({
      kind: o.kind, label: o.label || null, pricing: o.pricing, quantity: toNumberOrNull(o.quantity), scaling: o.scaling,
      defaultMaterialId: o.defaultMaterialId ? Number(o.defaultMaterialId) : null,
      defaultProductCost: toNumberOrNull(o.materials.find((m) => String(m.materialId) === o.defaultMaterialId)?.productCost),
    })),
    pricingMode: v.pricingMode, basePrice: toNumberOrNull(v.basePrice),
  }));
  const hasConfig = composition.length + labor.length + options.length > 0 || v.pricingMode !== "COST_PLUS";
  const preview = useQuery({
    queryKey: ["composition-preview", previewBody], enabled: canSeeCosts && hasConfig, placeholderData: (p) => p, retry: false,
    queryFn: () => api<CompositionPreview>("/pricing/composition-preview", { method: "POST", body: JSON.parse(previewBody) }),
  });

  const save = useMutation({
    mutationFn: () => {
      const local: Record<string, string> = {};
      if (!v.categoryId) local.categoryId = "Selecciona la categoría.";
      if (composition.some((c) => c.costBasis === "PER_UNIT" && (!c.quantity || c.quantity <= 0))) local.materials = "Indica una cantidad mayor a cero para cada material seleccionado.";
      if (v.timeMax && v.timeValue && Number(v.timeMax) < Number(v.timeValue)) local.manufacturingTimeMax = "El máximo debe ser mayor o igual al tiempo mínimo.";
      const badOption = options.find((o) => (o.pricing === "CONSUMPTION" && !(toNumberOrNull(o.quantity)! > 0)) || (o.pricing === "PER_PRODUCT" && o.materials.length === 0)
        || (o.pricing === "CONSUMPTION" && o.typeIds.length === 0 && o.materials.length === 0));
      if (badOption) local.options = badOption.pricing === "PER_PRODUCT" ? `«${badOption.label}»: agrega los materiales compatibles con su importe.`
        : badOption.typeIds.length === 0 ? `«${badOption.label}»: marca los tipos de material permitidos.` : `«${badOption.label}»: indica el consumo por mueble.`;
      if (canPrice && v.pricingMode !== "COST_PLUS" && !(toNumberOrNull(v.basePrice)! > 0)) local.basePrice = v.pricingMode === "FIXED_PRICE" ? "Indica el precio fijo." : "Indica el precio base.";
      if (Object.keys(local).length) { setErrors(local); throw new ApiError(400, "Revisa los campos marcados."); }
      const body = {
        baseCode: v.baseCode || null, categoryId: Number(v.categoryId), active: v.active,
        manufacturingTimeValue: toNumberOrNull(v.timeValue), manufacturingTimeMax: toNumberOrNull(v.timeMax), manufacturingTimeUnit: v.timeValue ? v.timeUnit : null,
        internalNotes: v.internalNotes || null, dimensionUnit: v.dimensionUnit, length: toNumberOrNull(v.length), width: toNumberOrNull(v.width),
        height: toNumberOrNull(v.height), diameter: toNumberOrNull(v.diameter), specialDimensions: v.specialDimensions || null,
        ...(canPrice ? {
          markupStrategy: v.markupStrategy || null, markupPercent: toNumberOrNull(v.markupPercent), packagingCost: toNumberOrNull(v.packagingCost), packagingMode: v.packagingMode,
          freightCost: toNumberOrNull(v.freightCost), freightMode: v.freightMode, freightAdjustable: v.freightAdjustable, packagingAdjustable: v.packagingAdjustable,
          pricingMode: v.pricingMode, basePrice: v.pricingMode === "COST_PLUS" ? null : toNumberOrNull(v.basePrice),
        } : {}),
        customDimensionsEnabled: v.customEnabled,
        referenceDimension: v.customEnabled ? v.referenceDimension : null,
        adjustmentMethod: v.customEnabled ? v.adjustmentMethod : null,
        referenceCostSource: v.customEnabled ? v.referenceCostSource : null,
        ...(canPrice ? { supplierReferenceCost: v.customEnabled && v.referenceCostSource === "SUPPLIER" ? toNumberOrNull(v.supplierReferenceCost) : null } : {}),
        customMinMeasure: v.customEnabled ? toNumberOrNull(v.customMin) : null, customMaxMeasure: v.customEnabled ? toNumberOrNull(v.customMax) : null,
        materials: composition, labor: laborBody, options: optionsBody, images: photos.map((p) => ({ fileId: p.fileId, main: p.main })),
        version: product?.version,
      };
      return product ? api<ProductDetail>(`/products/${product.id}`, { method: "PATCH", body }) : api<ProductDetail>("/products", { method: "POST", body });
    },
    meta: { silent: true },
    onSuccess: (p) => {
      setDirty(false);
      qc.invalidateQueries({ queryKey: ["products"] });
      qc.setQueryData(["product", p.id], p);
      toast.success(product ? "Producto actualizado" : "Producto creado", { description: p.baseCode });
      router.push(`/productos/${p.id}`);
    },
    onError: (e: ApiError) => {
      if (e.fieldErrors?.length) setErrors(Object.fromEntries(e.fieldErrors.map((f) => [f.field, f.message])));
      else if (e.status === 422 || e.status === 400) setErrors((x) => ({ ...x, form: e.message }));
      toast.error("No se pudo guardar", { description: e.message });
    },
  });

  const unit = v.dimensionUnit;
  const refKey = ({ LENGTH: "length", WIDTH: "width", HEIGHT: "height", DIAMETER: "diameter" } as const)[v.referenceDimension as "LENGTH"];
  const pv = preview.data;

  return (
    <form onSubmit={(e) => { e.preventDefault(); setErrors({}); save.mutate(); }} className="space-y-5" noValidate>
      <Card title="1. Información general">
        <div className="grid gap-4 p-5 sm:grid-cols-2 md:grid-cols-3">
          <Field label="Código" required error={errors.baseCode} hint={product ? "Cambiarlo no altera cotizaciones ya emitidas." : "Un solo código por mueble base; la tela y la madera se eligen al cotizar."}>
            <Input value={v.baseCode} onChange={(e) => set("baseCode", e.target.value.toUpperCase())} className="num uppercase" maxLength={40} />
          </Field>
          <Field label="Categoría" required error={errors.categoryId}>
            <Select value={v.categoryId} onChange={(e) => set("categoryId", e.target.value)} invalid={!!errors.categoryId}>
              <option value="">Selecciona…</option>
              {categories.data?.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.code})</option>)}
            </Select>
          </Field>
          <Field label="Estado"><Checkbox label="Activo (disponible para cotizar)" checked={v.active} onChange={(e) => set("active", e.target.checked)} /></Field>
          <Field label="Tiempo de fabricación" error={errors.manufacturingTimeValue}><Input type="number" min={1} value={v.timeValue} onChange={(e) => set("timeValue", e.target.value)} placeholder="8" /></Field>
          <Field label="Máximo (opcional)" error={errors.manufacturingTimeMax} hint="Para rangos, p. ej. 8 a 10."><Input type="number" min={1} value={v.timeMax} onChange={(e) => set("timeMax", e.target.value)} placeholder="10" /></Field>
          <Field label="Unidad de tiempo">
            <Select value={v.timeUnit} onChange={(e) => set("timeUnit", e.target.value)}>{Object.entries(timeUnit).map(([k, u]) => <option key={k} value={k}>{u.many}</option>)}</Select>
          </Field>
          <Field label="Observaciones internas" className="sm:col-span-2 md:col-span-3"><Textarea rows={2} value={v.internalNotes} onChange={(e) => set("internalNotes", e.target.value)} /></Field>
        </div>
        <div className="border-t border-line p-5">
          <p className="mb-1 text-sm font-medium">Medidas</p>
          <p className="mb-3 text-xs text-stone">Captura sólo las que apliquen. Si el mueble existe en varios tamaños, registra un código por tamaño.</p>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
            <Field label="Unidad"><Select value={v.dimensionUnit} onChange={(e) => set("dimensionUnit", e.target.value)}><option value="cm">cm</option><option value="m">m</option><option value="mm">mm</option><option value="in">pulgadas</option></Select></Field>
            {(["length", "width", "height", "diameter"] as const).map((k) => (
              <Field key={k} label={{ length: "Largo", width: "Ancho", height: "Alto", diameter: "Diámetro" }[k]} error={errors[k]}>
                <Input type="number" step="0.01" min={0} value={v[k]} onChange={(e) => set(k, e.target.value)} />
              </Field>
            ))}
            <Field label="Nota de medidas" className="col-span-2 md:col-span-5" hint="Ej. «Disponible en otras medidas bajo pedido»"><Input value={v.specialDimensions} onChange={(e) => set("specialDimensions", e.target.value)} /></Field>
          </div>
        </div>
        <div className="border-t border-line p-5">
          <p className="mb-3 text-sm font-medium">Fotografías <span className="font-normal text-stone">({photos.length})</span></p>
          <PhotoManager value={photos} onChange={touch(setPhotos)} />
        </div>
      </Card>

      <LaborEditor rows={labor} onChange={touch(setLabor)} suppliers={suppliers.data ?? []} canEditAmounts={canPrice} showAmounts={canSeeCosts} error={errors.labor} />

      <OptionsEditor rows={options} onChange={touch(setOptions)} materials={allMaterials} types={types.data ?? []} canEditAmounts={canPrice} showAmounts={canSeeCosts} error={errors.options} />

      <MaterialChecklist materials={fixedCandidates} loading={materials.isLoading} selected={selected} error={errors.materials}
        onChange={(next) => { setSelected(next); setDirty(true); }} showPrices={canSeeCosts} canEditCost={canPrice} />

      {canPrice ? (
        <Card title="Precio, flete y emplaye" description="Costo y precio de venta se manejan por separado. El sistema no inventa márgenes: usa la estrategia indicada o la general.">
          <div className="grid gap-4 p-5 md:grid-cols-3">
            <Field label="Modalidad del precio" className="md:col-span-3" error={errors.pricingMode}>
              <div className="grid gap-2 sm:grid-cols-3">
                {Object.entries(pricingModeLabel).map(([k, m]) => (
                  <label key={k} className="flex cursor-pointer gap-3 rounded-xl border border-line bg-white p-3 has-[:checked]:border-coffee has-[:checked]:ring-1 has-[:checked]:ring-coffee">
                    <input type="radio" name="pricingMode" value={k} checked={v.pricingMode === k} onChange={() => set("pricingMode", k as PricingMode)} className="mt-1 accent-[#402622]" />
                    <span><span className="block text-sm font-medium">{m.label}</span><span className="text-xs text-stone">{m.help}</span></span>
                  </label>
                ))}
              </div>
            </Field>
            {v.pricingMode !== "COST_PLUS" && (
              <Field label={v.pricingMode === "FIXED_PRICE" ? "Precio fijo (sin IVA)" : "Precio base de la configuración predeterminada (sin IVA)"} error={errors.basePrice} className="md:col-span-2">
                <CurrencyInput value={v.basePrice} onChange={(e) => set("basePrice", e.target.value)} />
              </Field>
            )}
            {v.pricingMode !== "COST_PLUS" && <span className="hidden md:block" />}
            <Field label="Estrategia de ganancia" hint={v.pricingMode === "BASE_PLUS_OPTIONS" ? "Se aplica a la diferencia de costo al cambiar tela o madera." : undefined}>
              <Select value={v.markupStrategy} onChange={(e) => set("markupStrategy", e.target.value)}><option value="">Usar configuración general</option>{Object.entries(markupStrategy).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
            </Field>
            <Field label="Porcentaje" error={errors.markupPercent} hint={v.markupStrategy === "MARGIN_ON_SALE" ? "Margen sobre el precio de venta (menor a 100%)." : "Incremento sobre el costo."}>
              <PercentageInput value={v.markupPercent} disabled={!v.markupStrategy} onChange={(e) => set("markupPercent", e.target.value)} />
            </Field>
            <span className="hidden md:block" />
            <Field label="Emplaye (importe)" error={errors.packagingCost}><CurrencyInput value={v.packagingCost} onChange={(e) => set("packagingCost", e.target.value)} /></Field>
            <Field label="El emplaye se maneja como" hint="Incluido o cobrado aparte, nunca ambos."><Select value={v.packagingMode} onChange={(e) => set("packagingMode", e.target.value)}>{Object.entries(chargeMode).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
            <Field label="Al cotizar"><Checkbox label="Permitir ajustar el emplaye" checked={v.packagingAdjustable} onChange={(e) => set("packagingAdjustable", e.target.checked)} /></Field>
            <Field label="Flete (importe)" error={errors.freightCost}><CurrencyInput value={v.freightCost} onChange={(e) => set("freightCost", e.target.value)} /></Field>
            <Field label="El flete se maneja como" hint="Incluido o cobrado aparte, nunca ambos."><Select value={v.freightMode} onChange={(e) => set("freightMode", e.target.value)}>{Object.entries(chargeMode).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
            <Field label="Al cotizar"><Checkbox label="Permitir ajustar el flete" checked={v.freightAdjustable} onChange={(e) => set("freightAdjustable", e.target.checked)} /></Field>
          </div>
        </Card>
      ) : (
        <Alert tone="info">El precio base, la estrategia de ganancia, el emplaye y el flete los define una persona con permiso para administrar precios.</Alert>
      )}

      <Card title="Medidas personalizadas" description="Permite cotizar este producto en otra medida usando regla de tres.">
        <div className="space-y-4 p-5">
          <Checkbox label="Permitir medidas personalizadas" checked={v.customEnabled} onChange={(e) => set("customEnabled", e.target.checked)} />
          {v.customEnabled && (
            <div className="grid gap-4 md:grid-cols-3">
              <Field label="Medida de referencia" error={errors.referenceDimension} hint={refKey && !v[refKey] ? `Captura el ${dimensionLabel[v.referenceDimension].toLowerCase()} original en «Medidas».` : undefined}>
                <Select value={v.referenceDimension} onChange={(e) => set("referenceDimension", e.target.value)}>{Object.entries(dimensionLabel).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
              </Field>
              <Field label={`Medida mínima (${unit})`} error={errors.customMinMeasure}><Input type="number" step="0.01" min={0} value={v.customMin} onChange={(e) => set("customMin", e.target.value)} /></Field>
              <Field label={`Medida máxima (${unit})`} error={errors.customMaxMeasure}><Input type="number" step="0.01" min={0} value={v.customMax} onChange={(e) => set("customMax", e.target.value)} /></Field>
              <Field label="Método de ajuste" className="md:col-span-3">
                <div className="grid gap-2 sm:grid-cols-2">
                  {Object.entries(adjustmentMethod).map(([k, m]) => (
                    <label key={k} className="flex cursor-pointer gap-3 rounded-xl border border-line bg-white p-3 has-[:checked]:border-coffee has-[:checked]:ring-1 has-[:checked]:ring-coffee">
                      <input type="radio" name="adjustmentMethod" value={k} checked={v.adjustmentMethod === k}
                        onChange={() => { set("adjustmentMethod", k); if (k === "BY_COMPONENTS") set("referenceCostSource", "MATERIALS"); }} className="mt-1 accent-[#402622]" />
                      <span><span className="block text-sm font-medium">{m.label}</span><span className="text-xs text-stone">{m.help}{k === "BY_COMPONENTS" && " La mano de obra fija no se escala."}</span></span>
                    </label>
                  ))}
                </div>
              </Field>
              <Field label="Costo de referencia" className="md:col-span-3" error={errors.referenceCostSource} hint="Se usa uno u otro, nunca ambos.">
                <div className="grid gap-2 sm:grid-cols-2">
                  {Object.entries(referenceSource).map(([k, m]) => {
                    const disabled = k === "SUPPLIER" && v.adjustmentMethod === "BY_COMPONENTS";
                    return (
                      <label key={k} className={cn("flex gap-3 rounded-xl border border-line bg-white p-3 has-[:checked]:border-coffee has-[:checked]:ring-1 has-[:checked]:ring-coffee", disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer")}>
                        <input type="radio" name="referenceCostSource" value={k} disabled={disabled} checked={v.referenceCostSource === k} onChange={() => set("referenceCostSource", k)} className="mt-1 accent-[#402622]" />
                        <span><span className="block text-sm font-medium">{m.label}</span><span className="text-xs text-stone">{disabled ? "No disponible con el método por componentes." : m.help}</span></span>
                      </label>
                    );
                  })}
                </div>
              </Field>
              {v.referenceCostSource === "SUPPLIER" && (canPrice ? (
                <Field label="Costo del proveedor (pieza completa, medidas originales)" error={errors.supplierReferenceCost} className="md:col-span-2">
                  <CurrencyInput value={v.supplierReferenceCost} onChange={(e) => set("supplierReferenceCost", e.target.value)} />
                </Field>
              ) : <Alert tone="info" className="md:col-span-3">El costo del proveedor lo captura una persona con permiso para administrar precios.</Alert>)}
            </div>
          )}
        </div>
      </Card>

      {canSeeCosts && hasConfig && pv && (
        <Card title="Resumen antes de guardar" description="Configuración predeterminada a medidas originales con los precios vigentes. Sin IVA.">
          <div className="grid gap-5 p-5 lg:grid-cols-2">
            <div>
              <p className="eyebrow mb-2">Costo de fabricación (interno)</p>
              <dl className="space-y-1.5 text-sm">
                <Row label="Mano de obra fija" value={money(pv.laborCost)} />
                <Row label={`Materiales fijos (${pv.materialsCount})`} value={money(pv.materialsCost)} />
                {pv.options.map((o) => (
                  <Row key={o.optionId} label={`${o.label}: ${o.materialName ?? "sin predeterminado"}`}
                    detail={o.materialId && o.quantity != null ? `${number(o.quantity)} ${o.unitCode ?? ""} × ${money(o.unitPrice)}` : o.materialId ? "Importe para este mueble" : undefined}
                    value={o.pending ? <span className="text-warning">Pendiente</span> : money(o.amount)} />
                ))}
                {(pv.packagingCost ?? 0) > 0 && <Row label={`Emplaye · ${chargeMode[pv.packagingMode ?? "IN_COST"]}`} value={money(pv.packagingCost)} />}
                {(pv.freightCost ?? 0) > 0 && <Row label={`Flete · ${chargeMode[pv.freightMode ?? "IN_COST"]}`} value={money(pv.freightCost)} />}
                <Row label="Costo total" value={money(pv.totalCost)} strong />
              </dl>
            </div>
            <div>
              <p className="eyebrow mb-2">Precio comercial</p>
              <dl className="space-y-1.5 text-sm">
                <Row label="Modalidad" value={pricingModeLabel[pv.pricingMode]?.label} />
                {pv.pricingMode !== "COST_PLUS" && <Row label={pv.pricingMode === "FIXED_PRICE" ? "Precio fijo" : "Precio base"} value={pv.basePrice != null ? money(pv.basePrice) : <span className="text-warning">Pendiente</span>} />}
                {pv.pricingMode === "COST_PLUS" && <Row label="Estrategia" value={pv.markupStrategy ? `${markupStrategy[pv.markupStrategy]} ${number(pv.markupPercent)}%` : "Configuración general"} />}
                {(pv.separateCharges ?? 0) > 0 && <Row label="Flete/emplaye cobrados aparte" value={money(pv.separateCharges)} />}
                <Row label="Precio de la configuración predeterminada" value={pv.valid && pv.unitPrice != null ? money(pv.unitPrice) : <span className="text-warning">Pendiente</span>} strong />
              </dl>
              {pv.pricingMode === "BASE_PLUS_OPTIONS" && pv.unitPrice != null && pv.totalCost != null && pv.unitPrice <= pv.totalCost && (
                <Alert tone="warning" className="mt-3">El precio base no cubre el costo de la configuración predeterminada. Revísalo.</Alert>
              )}
            </div>
          </div>
          {!pv.valid && pv.errors.length > 0 && <div className="px-5 pb-5"><Alert tone="warning" title="Pendiente para poder cotizar"><ul className="list-disc pl-5">{pv.errors.map((e, i) => <li key={i}>{e.message}</li>)}</ul></Alert></div>}
        </Card>
      )}

      {errors.form && <Alert tone="danger">{errors.form}</Alert>}
      <div className="sticky bottom-0 -mx-4 flex justify-end gap-2 border-t border-line bg-ivory/95 px-4 py-3 backdrop-blur md:-mx-8 md:px-8">
        <Button variant="outline" onClick={() => router.back()}>Cancelar</Button>
        <Button type="submit" loading={save.isPending} disabled={!!product && !dirty}>{product ? "Guardar cambios" : "Crear producto"}</Button>
      </div>
    </form>
  );
}

function Row({ label, value, detail, strong }: { label: string; value: React.ReactNode; detail?: string; strong?: boolean }) {
  return (
    <div className={cn("flex items-start justify-between gap-3", strong && "border-t border-line pt-1.5 font-semibold text-coffee")}>
      <dt className="min-w-0">{label}{detail && <span className="block text-xs font-normal text-stone">{detail}</span>}</dt>
      <dd className="num shrink-0">{value}</dd>
    </div>
  );
}

/** Lista de materiales tipo checklist: marcar = incluir en el producto con su cantidad. */
export function MaterialChecklist({ materials, loading, selected, onChange, error, showPrices, canEditCost }: {
  materials: Material[]; loading?: boolean; selected: Record<number, Selected>; onChange: (s: Record<number, Selected>) => void; error?: string; showPrices: boolean;
  canEditCost: boolean;
}) {
  const [q, setQ] = React.useState("");
  const [onlySelected, setOnlySelected] = React.useState(false);
  const norm = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const visible = materials.filter((m) => (!q || norm(m.name).includes(norm(q)) || norm(m.materialTypeName ?? "").includes(norm(q))) && (!onlySelected || selected[m.id]));
  const groups = new Map<string, Material[]>();
  visible.forEach((m) => { const k = m.materialTypeName ?? "Otros"; groups.set(k, [...(groups.get(k) ?? []), m]); });
  const count = Object.keys(selected).length;
  const toggle = (m: Material, on: boolean) => {
    const next = { ...selected };
    if (on) next[m.id] = {
      quantity: "1", scaling: m.unitCode === "SRV" || m.unitCode === "JGO" ? "FIXED" : "LINEAR",
      costBasis: m.costBasis ?? (m.priceStatus === "PER_PRODUCT" ? "PER_PRODUCT" : "PER_UNIT"), productCost: "",
    };
    else delete next[m.id];
    onChange(next);
  };
  const upd = (id: number, patch: Partial<Selected>) => onChange({ ...selected, [id]: { ...selected[id], ...patch } });
  return (
    <Card title={`Materiales fijos (${count} seleccionados)`}
      description="Materiales que siempre lleva el mueble y no se eligen al cotizar (herrajes, hule espuma, piel fija…). Los personalizables van en «Opciones personalizables».">
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3">
        <SearchInput value={q} onChange={setQ} placeholder="Buscar material o tipo" className="sm:w-72" />
        <Checkbox label="Mostrar sólo seleccionados" checked={onlySelected} onChange={(e) => setOnlySelected(e.target.checked)} />
      </div>
      {error && <div className="px-5 pt-3"><Alert tone="danger">{error}</Alert></div>}
      <div className="max-h-[520px] overflow-y-auto">
        {loading && <p className="p-5 text-sm text-stone">Cargando materiales…</p>}
        {!loading && visible.length === 0 && <p className="p-5 text-sm text-stone">No hay materiales que coincidan.</p>}
        {[...groups.entries()].map(([type, list]) => (
          <fieldset key={type} className="border-b border-line last:border-0">
            <legend className="eyebrow px-5 pt-3">{type}</legend>
            <ul className="divide-y divide-line/60">
              {list.map((m) => {
                const sel = selected[m.id];
                return (
                  <li key={m.id} className={cn("flex flex-wrap items-center gap-3 px-5 py-2.5", sel && "bg-sand/15")}>
                    <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                      <input type="checkbox" className="h-4 w-4 accent-[#402622]" checked={!!sel} onChange={(e) => toggle(m, e.target.checked)} aria-label={`Incluir ${m.name}`} />
                      <Thumb url={thumbOf(m.image)} alt={m.name} className="h-8 w-8" />
                      <span className="min-w-0">
                        <span className="block truncate text-sm">{m.name}</span>
                        <span className="text-xs text-stone">{unitName[m.unitCode] ?? m.unitCode}
                          {showPrices && m.priceStatus !== "PER_PRODUCT" && m.effectiveUnitPrice != null && ` · ${money(m.effectiveUnitPrice)}`}
                        </span>
                      </span>
                    </label>
                    {m.priceStatus === "PENDING" && <StatusBadge label={priceStatus.PENDING.label} tone="warning" />}
                    {sel && (
                      <div className="flex flex-wrap items-center gap-2">
                        <Select value={sel.costBasis} onChange={(e) => upd(m.id, { costBasis: e.target.value as CostBasis })} className="w-48" aria-label={`Forma de costeo de ${m.name}`}>
                          {Object.entries(costBasisLabel).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                        </Select>
                        {sel.costBasis === "PER_PRODUCT" ? (
                          canEditCost ? (
                            <Input type="number" min={0} step="0.01" value={sel.productCost} placeholder="Pendiente" onChange={(e) => upd(m.id, { productCost: e.target.value })}
                              className="w-36" aria-label={`Precio del carpintero de ${m.name} para este mueble`} />
                          ) : <span className="w-36 text-xs text-stone">Precio del carpintero</span>
                        ) : (
                          <>
                            <Input type="number" min={0.0001} step="0.0001" value={sel.quantity} onChange={(e) => upd(m.id, { quantity: e.target.value })} className="w-24" aria-label={`Cantidad de ${m.name}`} />
                            <span className="w-10 text-xs text-stone">{m.unitCode}</span>
                          </>
                        )}
                        <Select value={sel.scaling} onChange={(e) => upd(m.id, { scaling: e.target.value as Scaling })} className="w-52" aria-label={`Escalado de ${m.name}`}>
                          {Object.entries(scalingLabel).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                        </Select>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </fieldset>
        ))}
      </div>
    </Card>
  );
}
