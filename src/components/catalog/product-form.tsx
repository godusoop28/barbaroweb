"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Trash2, UserPlus } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type {
  CatalogSource, CompositionPreview, CostMethod, ItemScaling, Material, MaterialCostMode, PriceMethod, PricingMode, ProductDetail, Scaling, Supplier,
} from "@/types/api";
import {
  adjustmentMethod, chargeMode, costMethod as costMethodLabel, dimensionLabel, itemScaling, markupStrategy, materialCostMode, priceMethod as priceMethodLabel,
  pricingMode as pricingModeLabel, priceStatus, referenceSource, scalingLabel, timeUnit, unitName,
} from "@/lib/labels";
import { money, number, percent } from "@/lib/format";
import { cn, toNumberOrNull } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Alert, Card, StatusBadge } from "@/components/ui/feedback";
import { Checkbox, CurrencyInput, Field, Input, PercentageInput, Select, Textarea } from "@/components/ui/field";
import { SearchInput } from "@/components/ui/data-table";
import { Modal } from "@/components/ui/overlay";
import { useAllMaterials, useAllSuppliers, useCategories, useMaterialTypes } from "@/hooks/use-catalog";
import { useSession } from "@/providers/session";
import { PhotoManager, Thumb, thumbOf, type PhotoItem } from "./media";
import { LaborEditor, OptionsEditor, rowKey, type LaborRow, type OptionRow } from "./product-config-editors";

const s = (v?: number | null) => (v === undefined || v === null ? "" : String(v));

/** Material marcado en el checklist y su participación económica. */
export type Selected = { quantity: string; scaling: Scaling; mode: MaterialCostMode; productCost: string; includedKey: string | null };

/** Fila de "Presupuestos y costos de fabricación". key: identificador local (los materiales incluidos la referencian). */
type ItemRow = {
  key: string; id?: number; concept: string; supplierId: string; amount: string; quantity: string; scaling: ItemScaling;
  budgetDate: string; budgetReference: string; validationStatus?: string; sourceReference?: string | null;
};

type FormState = {
  baseCode: string; categoryId: string; active: boolean;
  timeValue: string; timeMax: string; timeUnit: string; internalNotes: string;
  dimensionUnit: string; length: string; width: string; height: string; diameter: string; specialDimensions: string;
  markupStrategy: string; markupPercent: string; packagingCost: string; packagingMode: string; freightCost: string; freightMode: string;
  freightAdjustable: boolean; packagingAdjustable: boolean; pricingMode: PricingMode; basePrice: string;
  logisticsCost: string; logisticsMode: string;
  costMethod: CostMethod; priceMethod: PriceMethod; manualPrice: string; manualPriceSource: string;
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
    logisticsCost: s(p?.logisticsCost), logisticsMode: p?.logisticsMode ?? "IN_COST",
    costMethod: p?.costMethod ?? "AUTOMATIC", priceMethod: p?.priceMethod ?? "AUTOMATIC", manualPrice: s(p?.manualPrice), manualPriceSource: p?.manualPriceSource ?? "",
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

let keySeq = 0;
const newKey = () => `n${++keySeq}`;
const emptyRow = (): ItemRow => ({ key: newKey(), concept: "", supplierId: "", amount: "", quantity: "1", scaling: "LINEAR", budgetDate: "", budgetReference: "" });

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
  const suppliers = useAllSuppliers(canSeeCosts);
  const [v, setV] = React.useState<FormState>(() => initial(product));
  const [labor, setLabor] = React.useState<LaborRow[]>(() => initialLabor(product));
  const [options, setOptions] = React.useState<OptionRow[]>(() => initialOptions(product));
  const [photos, setPhotos] = React.useState<PhotoItem[]>(() => (product?.images ?? []).map((i) => ({ fileId: i.file.id, url: i.file.url, thumbUrl: i.file.thumbUrl, main: i.main })));
  const [items, setItems] = React.useState<ItemRow[]>(() => (product?.costItems ?? []).map((i) => ({
    key: `id${i.id}`, id: i.id, concept: i.concept, supplierId: i.supplierId ? String(i.supplierId) : "", amount: s(i.amount), quantity: s(i.quantity) || "1",
    scaling: i.scaling, budgetDate: i.budgetDate ?? "", budgetReference: i.budgetReference ?? "", validationStatus: i.validationStatus, sourceReference: i.sourceReference,
  })));
  const [selected, setSelected] = React.useState<Record<number, Selected>>(() =>
    Object.fromEntries((product?.materials ?? []).map((m) => [m.materialId, {
      quantity: s(m.quantity), scaling: m.scaling, mode: m.costMode ?? (m.costBasis === "PER_PRODUCT" ? "MANUAL" : "AUTOMATIC"),
      productCost: s(m.productCost), includedKey: m.includedInCostItemId ? `id${m.includedInCostItemId}` : null,
    }])));
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [dirty, setDirty] = React.useState(false);
  const set = <K extends keyof FormState>(k: K, value: FormState[K]) => { setV((x) => ({ ...x, [k]: value })); setDirty(true); };
  const touch = <T,>(fn: (x: T) => void) => (x: T) => { fn(x); setDirty(true); };
  const priceInput = React.useRef<HTMLInputElement>(null);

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

  const usesItems = v.costMethod !== "AUTOMATIC";
  const itemIndex = (key: string | null) => (key ? items.findIndex((r) => r.key === key) : -1);
  const composition = Object.entries(selected).map(([id, x]) => {
    const idx = x.mode === "INCLUDED" && usesItems ? itemIndex(x.includedKey) : -1;
    return {
      materialId: Number(id), quantity: x.mode === "MANUAL" ? null : toNumberOrNull(x.quantity), scaling: x.scaling, costMode: x.mode,
      productCost: x.mode === "MANUAL" ? toNumberOrNull(x.productCost) : null, includedInCostItemIndex: idx >= 0 ? idx : null,
    };
  });
  const costItems = items.map((r) => ({
    id: r.id ?? null, concept: r.concept.trim() || null, supplierId: r.supplierId ? Number(r.supplierId) : null, materialId: null, costType: null,
    amount: toNumberOrNull(r.amount), quantity: toNumberOrNull(r.quantity) ?? 1, scaling: r.scaling, budgetDate: r.budgetDate || null,
    budgetReference: r.budgetReference.trim() || null, notes: null, active: true,
  }));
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
    productId: product?.id ?? null,
    materials: composition.filter((c) => c.costMode !== "AUTOMATIC" || (c.quantity && c.quantity > 0)),
    packagingCost: toNumberOrNull(v.packagingCost), packagingMode: v.packagingMode, freightCost: toNumberOrNull(v.freightCost), freightMode: v.freightMode,
    logisticsCost: toNumberOrNull(v.logisticsCost), logisticsMode: v.logisticsMode,
    markupStrategy: v.markupStrategy || null, markupPercent: toNumberOrNull(v.markupPercent),
    costMethod: v.costMethod, priceMethod: v.priceMethod, manualPrice: toNumberOrNull(v.manualPrice),
    costItems: usesItems ? costItems.map((c) => ({ concept: c.concept, supplierId: c.supplierId, costType: null, amount: c.amount, quantity: c.quantity, scaling: c.scaling })) : [],
    labor: labor.map((l) => ({ concept: l.concept, label: l.label || null, amount: toNumberOrNull(l.amount) })),
    options: options.map((o) => ({
      kind: o.kind, label: o.label || null, pricing: o.pricing, quantity: toNumberOrNull(o.quantity), scaling: o.scaling,
      defaultMaterialId: o.defaultMaterialId ? Number(o.defaultMaterialId) : null,
      defaultProductCost: toNumberOrNull(o.materials.find((m) => String(m.materialId) === o.defaultMaterialId)?.productCost),
    })),
    pricingMode: v.pricingMode, basePrice: toNumberOrNull(v.basePrice),
  }));
  const hasEconomics = composition.length + labor.length + options.length > 0 || (usesItems && items.length > 0)
    || (v.priceMethod === "MANUAL" && !!v.manualPrice) || v.pricingMode !== "COST_PLUS";
  const preview = useQuery({
    queryKey: ["composition-preview", previewBody], enabled: canSeeCosts && hasEconomics, placeholderData: (p) => p, retry: false,
    queryFn: () => api<CompositionPreview>("/pricing/composition-preview", { method: "POST", body: JSON.parse(previewBody) }),
  });
  const catalog = useQuery({
    queryKey: ["product", product?.id, "catalog-source"], enabled: !!product && canPrice,
    queryFn: () => api<CatalogSource>(`/products/${product!.id}/catalog-source`),
  });
  const catalogPrices = (catalog.data?.priceReferences ?? []).filter((r) => r.referencePriceMxn != null && r.referencePriceMxn > 0);

  const save = useMutation({
    mutationFn: () => {
      const local: Record<string, string> = {};
      if (!v.categoryId) local.categoryId = "Selecciona la categoría.";
      if (composition.some((c) => c.costMode === "AUTOMATIC" && (!c.quantity || c.quantity <= 0))) local.materials = "Indica una cantidad mayor a cero para cada material que se calcula por cantidad.";
      if (v.timeMax && v.timeValue && Number(v.timeMax) < Number(v.timeValue)) local.manufacturingTimeMax = "El máximo debe ser mayor o igual al tiempo mínimo.";
      const badOption = options.find((o) => (o.pricing === "CONSUMPTION" && !(toNumberOrNull(o.quantity)! > 0)) || (o.pricing === "PER_PRODUCT" && o.materials.length === 0)
        || (o.pricing === "CONSUMPTION" && o.typeIds.length === 0 && o.materials.length === 0));
      if (badOption) local.options = badOption.pricing === "PER_PRODUCT" ? `«${badOption.label}»: agrega los materiales compatibles con su importe.`
        : badOption.typeIds.length === 0 ? `«${badOption.label}»: marca los tipos de material permitidos.` : `«${badOption.label}»: indica el consumo por mueble.`;
      if (canPrice && v.priceMethod === "AUTOMATIC" && v.pricingMode !== "COST_PLUS" && !(toNumberOrNull(v.basePrice)! > 0)) local.basePrice = v.pricingMode === "FIXED_PRICE" ? "Indica el precio fijo." : "Indica el precio base.";
      if (canPrice && v.priceMethod === "MANUAL" && !(toNumberOrNull(v.manualPrice)! > 0)) local.manualPrice = "Indica el precio de venta (sin IVA) o usa el precio automático.";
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
          logisticsCost: toNumberOrNull(v.logisticsCost) ?? 0, logisticsMode: v.logisticsMode,
          costMethod: v.costMethod, priceMethod: v.priceMethod, manualPrice: toNumberOrNull(v.manualPrice), manualPriceSource: v.manualPriceSource || null,
          costItems,
        } : {}),
        customDimensionsEnabled: v.customEnabled,
        referenceDimension: v.customEnabled ? v.referenceDimension : null,
        adjustmentMethod: v.customEnabled ? v.adjustmentMethod : null,
        referenceCostSource: v.customEnabled ? (v.costMethod === "AUTOMATIC" ? v.referenceCostSource : "MATERIALS") : null,
        ...(canPrice ? { supplierReferenceCost: v.customEnabled && v.referenceCostSource === "SUPPLIER" && v.costMethod === "AUTOMATIC" ? toNumberOrNull(v.supplierReferenceCost) : null } : {}),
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
  const setManual = (value: number | null | undefined, source: string) => {
    if (value == null) return;
    setV((x) => ({ ...x, priceMethod: "MANUAL", manualPrice: String(value), manualPriceSource: source }));
    setDirty(true);
  };
  const updItems = (next: ItemRow[]) => {
    setItems(next);
    setDirty(true);
    // Materiales incluidos en un concepto eliminado quedan sin referencia
    const keys = new Set(next.map((r) => r.key));
    setSelected((cur) => Object.fromEntries(Object.entries(cur).map(([k, x]) => [k, x.includedKey && !keys.has(x.includedKey) ? { ...x, includedKey: null } : x])));
  };
  const p = preview.data;

  return (
    <form onSubmit={(e) => { e.preventDefault(); setErrors({}); save.mutate(); }} className="space-y-5" noValidate>
      <Card title="Información general">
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
        onChange={(next) => { setSelected(next); setDirty(true); }} showPrices={canSeeCosts} showModes={canSeeCosts} canEditCost={canPrice}
        costMethod={v.costMethod} costItems={usesItems ? items.map((r, i) => ({ key: r.key, label: rowLabel(r, i, suppliers.data) })) : []} />

      {/* 4 · Costos de fabricación */}
      {canSeeCosts && (
        <Card title="Costos de fabricación" description="Elige cómo se obtiene el costo de fabricación de este mueble.">
          <div className="space-y-4 p-5">
            <Choice name="costMethod" value={v.costMethod} options={costMethodLabel} disabled={!canPrice} onChange={(k) => set("costMethod", k as CostMethod)} columns={3} />
            {usesItems ? (
              <CostItemsTable rows={items} onChange={updItems} suppliers={suppliers.data ?? []} readOnly={!canPrice}
                canCreateSupplier={can("SUPPLIERS_MANAGE")} onSupplierCreated={() => qc.invalidateQueries({ queryKey: ["suppliers"] })} />
            ) : items.length > 0 ? (
              <Alert tone="info">Hay {items.length} presupuesto(s) registrado(s) que no se suman con el método automático. Cambia a Manual o Mixto para usarlos.</Alert>
            ) : null}
          </div>
        </Card>
      )}

      {/* Flete y emplaye */}
      {canPrice ? (
        <Card title="Flete y emplaye" description="Se configuran en el producto; la cotización los toma de aquí. Cada uno se incluye en el precio o se cobra aparte, nunca ambos.">
          <div className="grid gap-4 p-5 md:grid-cols-3">
            <Field label="Emplaye (importe)" error={errors.packagingCost}><CurrencyInput value={v.packagingCost} onChange={(e) => set("packagingCost", e.target.value)} /></Field>
            <Field label="El emplaye se maneja como"><Select value={v.packagingMode} onChange={(e) => set("packagingMode", e.target.value)}>{Object.entries(chargeMode).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
            <Field label="Al cotizar"><Checkbox label="Permitir ajustar el emplaye" checked={v.packagingAdjustable} onChange={(e) => set("packagingAdjustable", e.target.checked)} /></Field>
            <Field label="Flete (importe)" error={errors.freightCost}><CurrencyInput value={v.freightCost} onChange={(e) => set("freightCost", e.target.value)} /></Field>
            <Field label="El flete se maneja como"><Select value={v.freightMode} onChange={(e) => set("freightMode", e.target.value)}>{Object.entries(chargeMode).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
            <Field label="Al cotizar"><Checkbox label="Permitir ajustar el flete" checked={v.freightAdjustable} onChange={(e) => set("freightAdjustable", e.target.checked)} /></Field>
            <Field label="Flete y emplaye juntos (opcional)" error={errors.logisticsCost} hint="Cuando un solo importe incluye ambos; no se divide ni se suma otra vez.">
              <CurrencyInput value={v.logisticsCost} onChange={(e) => set("logisticsCost", e.target.value)} />
            </Field>
            <Field label="Flete y emplaye juntos se maneja como" className="md:col-span-2"><Select value={v.logisticsMode} onChange={(e) => set("logisticsMode", e.target.value)}>{Object.entries(chargeMode).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
          </div>
        </Card>
      ) : (
        <Alert tone="info">El flete, el emplaye y el precio de venta los define una persona con permiso para administrar precios.</Alert>
      )}

      {/* 6 · Precio de venta */}
      {canPrice && (
        <Card title="Precio de venta" description="Independiente del método de costo. Precios sin IVA.">
          <div className="space-y-4 p-5">
            <Choice name="priceMethod" value={v.priceMethod} options={priceMethodLabel} onChange={(k) => set("priceMethod", k as PriceMethod)} columns={2} />
            {v.priceMethod === "AUTOMATIC" && (
              <div className="grid gap-4 md:grid-cols-3">
                <Field label="Modalidad del precio automático" className="md:col-span-3" error={errors.pricingMode}>
                  <Choice name="pricingMode" value={v.pricingMode} options={pricingModeLabel} onChange={(k) => set("pricingMode", k as PricingMode)} columns={3} />
                </Field>
                {v.pricingMode !== "COST_PLUS" && (
                  <Field label={v.pricingMode === "FIXED_PRICE" ? "Precio fijo (sin IVA)" : "Precio base de la configuración predeterminada (sin IVA)"} error={errors.basePrice} className="md:col-span-2"
                    hint={v.pricingMode === "BASE_PLUS_OPTIONS" ? "Al cambiar tela o madera se suma la diferencia de costo con la estrategia de ganancia." : "La personalización no modifica este precio."}>
                    <CurrencyInput value={v.basePrice} onChange={(e) => set("basePrice", e.target.value)} />
                  </Field>
                )}
              </div>
            )}
            <div className="grid gap-4 md:grid-cols-3">
              <Field label={v.priceMethod === "MANUAL" ? "Estrategia para el precio sugerido" : "Estrategia de ganancia"} hint="Vacío = configuración general.">
                <Select value={v.markupStrategy} onChange={(e) => set("markupStrategy", e.target.value)}><option value="">Usar configuración general</option>{Object.entries(markupStrategy).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
              </Field>
              <Field label="Porcentaje" error={errors.markupPercent} hint={v.markupStrategy === "MARGIN_ON_SALE" ? "Precio = costo ÷ (1 − %). Menor a 100%." : "Precio = costo × (1 + %). ×1.5 = 50%."}>
                <PercentageInput value={v.markupPercent} disabled={!v.markupStrategy} onChange={(e) => set("markupPercent", e.target.value)} />
              </Field>
              {v.priceMethod === "MANUAL" && (
                <Field label="Precio de venta (sin IVA)" required error={errors.manualPrice}
                  hint={v.manualPriceSource === "FILE" ? "Tomado del archivo de precios (pendiente de validar)." : v.manualPriceSource === "CATALOG" ? "Tomado del catálogo." : undefined}>
                  <CurrencyInput ref={priceInput} value={v.manualPrice} onChange={(e) => { set("manualPrice", e.target.value); set("manualPriceSource", "MANUAL"); }} />
                </Field>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" disabled={p?.suggestedPrice == null} onClick={() => setManual(p?.suggestedPrice, "SUGGESTED")}>
                Usar precio sugerido{p?.suggestedPrice != null ? ` (${money(p.suggestedPrice)})` : ""}
              </Button>
              {catalogPrices.length === 1 && (
                <Button size="sm" variant="outline" onClick={() => setManual(catalogPrices[0].referencePriceMxn, "CATALOG")}>Usar precio de catálogo ({money(catalogPrices[0].referencePriceMxn)})</Button>
              )}
              <Button size="sm" variant="outline" onClick={() => { set("priceMethod", "MANUAL"); setTimeout(() => priceInput.current?.focus(), 0); }}>Establecer precio manual</Button>
            </div>
            {catalogPrices.length > 1 && (
              <div className="rounded-xl border border-line bg-white p-3">
                <p className="mb-2 text-xs text-stone">Precios del catálogo para este producto (elige la condición correcta):</p>
                <div className="flex flex-wrap gap-2">
                  {catalogPrices.map((r) => (
                    <Button key={r.id} size="sm" variant="secondary" onClick={() => setManual(r.referencePriceMxn, "CATALOG")}>
                      {r.materialCondition ?? r.presentationLabel ?? "Catálogo"} · {money(r.referencePriceMxn)}
                    </Button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </Card>
      )}


      {/* 8 · Medidas personalizadas */}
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
              <Field label="Método de ajuste" className="md:col-span-3" hint={v.adjustmentMethod === "BY_COMPONENTS" ? "Cada material y presupuesto se ajusta según lo indicado en su fila (proporcional, superficie, fijo o manual)." : undefined}>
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
              {v.costMethod === "AUTOMATIC" && (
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
              )}
              {v.costMethod === "AUTOMATIC" && v.referenceCostSource === "SUPPLIER" && (canPrice ? (
                <Field label="Costo del proveedor (pieza completa, medidas originales)" error={errors.supplierReferenceCost} className="md:col-span-2">
                  <CurrencyInput value={v.supplierReferenceCost} onChange={(e) => set("supplierReferenceCost", e.target.value)} />
                </Field>
              ) : <Alert tone="info" className="md:col-span-3">El costo del proveedor lo captura una persona con permiso para administrar precios.</Alert>)}
            </div>
          )}
        </div>
      </Card>

      {canSeeCosts && hasEconomics && p && (
        <Card title="Resumen antes de guardar" description="Configuración predeterminada a medidas originales con los precios vigentes. Sin IVA. Ganancia bruta estimada (no es utilidad fiscal).">
          <div className="grid gap-5 p-5 lg:grid-cols-2">
            <div>
              <p className="eyebrow mb-2">Costo de fabricación (interno)</p>
              <dl className="space-y-1.5 text-sm">
                <Row label="Mano de obra fija" value={money(p.laborCost)} />
                <Row label={`Materiales fijos (${p.materialsCount})`} value={money(p.materialsCost)} />
                {(p.costItemsCost ?? 0) > 0 && <Row label="Presupuestos y costos manuales" value={money(p.costItemsCost)} />}
                {(p.options ?? []).map((o) => (
                  <Row key={o.optionId} label={`${o.label}: ${o.materialName ?? "sin predeterminado"}`}
                    detail={o.materialId && o.quantity != null ? `${number(o.quantity)} ${o.unitCode ?? ""} × ${money(o.unitPrice)}` : o.materialId ? "Importe para este mueble" : undefined}
                    value={o.pending ? <span className="text-warning">Pendiente</span> : money(o.amount)} />
                ))}
                {(p.packagingCost ?? 0) > 0 && <Row label={`Emplaye · ${chargeMode[p.packagingMode ?? v.packagingMode]}`} value={money(p.packagingCost)} />}
                {(p.freightCost ?? 0) > 0 && <Row label={`Flete · ${chargeMode[p.freightMode ?? v.freightMode]}`} value={money(p.freightCost)} />}
                {(p.logisticsCost ?? 0) > 0 && <Row label={`Flete y emplaye · ${chargeMode[v.logisticsMode]}`} value={money(p.logisticsCost)} />}
                <Row label="Costo total" value={p.costKnown && p.totalCost != null ? money(p.totalCost) : <span className="text-warning">Pendiente</span>} strong />
              </dl>
            </div>
            <div>
              <p className="eyebrow mb-2">Precio comercial</p>
              <dl className="space-y-1.5 text-sm">
                <Row label="Precio de venta" value={p.priceMethod === "MANUAL" ? priceMethodLabel.MANUAL.label : pricingModeLabel[p.pricingMode]?.label} />
                {p.priceMethod !== "MANUAL" && p.pricingMode !== "COST_PLUS" && <Row label={p.pricingMode === "FIXED_PRICE" ? "Precio fijo" : "Precio base"} value={p.basePrice != null ? money(p.basePrice) : <span className="text-warning">Pendiente</span>} />}
                {p.priceMethod !== "MANUAL" && p.pricingMode === "COST_PLUS" && <Row label="Estrategia" value={p.markupStrategy ? `${markupStrategy[p.markupStrategy]} ${number(p.markupPercent)}%` : "Configuración general"} />}
                <Row label="Precio sugerido" value={p.suggestedPrice != null ? money(p.suggestedPrice) : "No disponible"} />
                {(p.separateCharges ?? 0) > 0 && <Row label="Flete/emplaye cobrados aparte" value={money(p.separateCharges)} />}
                <Row label="Precio de la configuración predeterminada" value={p.salePrice != null ? money(p.salePrice) : p.valid && p.unitPrice != null ? money(p.unitPrice) : <span className="text-warning">Pendiente</span>} strong />
                <Row label="Ganancia estimada" value={p.estimatedProfit != null ? <span className={p.estimatedProfit < 0 ? "text-danger" : "text-success"}>{money(p.estimatedProfit)}</span> : "No disponible"} />
                <Row label="Incremento real sobre costo" value={p.estimatedMarkupPercent != null ? percent(p.estimatedMarkupPercent) : "No disponible"} />
                <Row label="Margen real sobre venta" value={p.estimatedMarginPercent != null ? percent(p.estimatedMarginPercent) : "No disponible"} />
              </dl>
              {p.pricingMode === "BASE_PLUS_OPTIONS" && p.priceMethod !== "MANUAL" && p.unitPrice != null && p.totalCost != null && p.unitPrice <= p.totalCost && (
                <Alert tone="warning" className="mt-3">El precio base no cubre el costo de la configuración predeterminada. Revísalo.</Alert>
              )}
            </div>
          </div>
          {(p.errors.length > 0 || (p.warnings ?? []).length > 0) && (
            <div className="space-y-2 px-5 pb-5">
              {p.errors.length > 0 && <Alert tone="warning" title="Pendiente para poder cotizar"><ul className="list-disc pl-5">{p.errors.map((e, i) => <li key={i}>{e.message}</li>)}</ul></Alert>}
              {(p.warnings ?? []).length > 0 && <Alert tone="info"><ul className="list-disc pl-5">{p.warnings.map((e, i) => <li key={i}>{e.message}</li>)}</ul></Alert>}
            </div>
          )}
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

function rowLabel(r: ItemRow, i: number, suppliers?: Supplier[]) {
  const sup = suppliers?.find((x) => String(x.id) === r.supplierId)?.tradeName;
  const concept = r.concept.trim() || (sup ? "Presupuesto de proveedor" : `Concepto ${i + 1}`);
  return sup && concept !== sup ? `${concept} · ${sup}` : concept;
}

/** Tarjetas de opción única (método de costo / precio). */
function Choice({ name, value, options, onChange, disabled, columns }: {
  name: string; value: string; options: Record<string, { label: string; help: string }>; onChange: (k: string) => void; disabled?: boolean; columns: 2 | 3;
}) {
  return (
    <div className={cn("grid gap-2", columns === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2")} role="radiogroup">
      {Object.entries(options).map(([k, m]) => (
        <label key={k} className={cn("flex gap-3 rounded-xl border border-line bg-white p-3 has-[:checked]:border-coffee has-[:checked]:ring-1 has-[:checked]:ring-coffee", disabled ? "cursor-not-allowed opacity-70" : "cursor-pointer")}>
          <input type="radio" name={name} value={k} checked={value === k} disabled={disabled} onChange={() => onChange(k)} className="mt-1 accent-[#402622]" />
          <span><span className="block text-sm font-medium">{m.label}</span><span className="text-xs text-stone">{m.help}</span></span>
        </label>
      ))}
    </div>
  );
}

/** Tabla "Presupuestos y costos de fabricación": varios proveedores y conceptos por producto. */
function CostItemsTable({ rows, onChange, suppliers, readOnly, canCreateSupplier, onSupplierCreated }: {
  rows: ItemRow[]; onChange: (r: ItemRow[]) => void; suppliers: Supplier[]; readOnly: boolean; canCreateSupplier: boolean; onSupplierCreated: () => void;
}) {
  const [creatingFor, setCreatingFor] = React.useState<string | null>(null);
  const upd = (key: string, patch: Partial<ItemRow>) => onChange(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const total = rows.reduce((t, r) => t + (toNumberOrNull(r.amount) ?? 0) * (toNumberOrNull(r.quantity) ?? 1), 0);
  const pending = rows.filter((r) => toNumberOrNull(r.amount) == null).length;
  return (
    <div className="rounded-xl border border-line bg-white">
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div>
          <p className="text-sm font-medium text-coffee">Presupuestos y costos de fabricación</p>
          <p className="text-xs text-stone">Un renglón por presupuesto o concepto (carpintería, tapicería, herrería, piedra…). Importe vacío = pendiente.</p>
        </div>
        {!readOnly && <Button size="sm" variant="secondary" onClick={() => onChange([...rows, emptyRow()])}><Plus className="h-4 w-4" />Agregar concepto</Button>}
      </div>
      {rows.length === 0 ? (
        <p className="px-4 py-5 text-sm text-stone">Sin conceptos. Agrega el presupuesto de cada proveedor o un importe general de fabricación.</p>
      ) : (
        <ul className="divide-y divide-line/70">
          {rows.map((r) => (
            <li key={r.key} className="grid gap-2 px-4 py-3 md:grid-cols-12">
              <Field label="Concepto" className="md:col-span-3">
                <Input value={r.concept} disabled={readOnly} maxLength={200} placeholder={r.supplierId ? "Presupuesto de proveedor" : "Costo de fabricación"}
                  onChange={(e) => upd(r.key, { concept: e.target.value })} />
              </Field>
              <Field label="Proveedor (opcional)" className="md:col-span-3">
                <div className="flex gap-1">
                  <Select value={r.supplierId} disabled={readOnly} onChange={(e) => upd(r.key, { supplierId: e.target.value })}>
                    <option value="">Sin proveedor</option>
                    {suppliers.map((sup) => <option key={sup.id} value={sup.id}>{sup.tradeName}</option>)}
                  </Select>
                  {!readOnly && canCreateSupplier && (
                    <Button size="icon" variant="ghost" title="Registrar proveedor" aria-label="Registrar proveedor" onClick={() => setCreatingFor(r.key)}><UserPlus className="h-4 w-4" /></Button>
                  )}
                </div>
              </Field>
              <Field label="Importe" className="md:col-span-2">
                <CurrencyInput value={r.amount} disabled={readOnly} placeholder="Pendiente" onChange={(e) => upd(r.key, { amount: e.target.value })} />
              </Field>
              <Field label="Cant." className="md:col-span-1">
                <Input type="number" min={0.0001} step="0.0001" value={r.quantity} disabled={readOnly} onChange={(e) => upd(r.key, { quantity: e.target.value })} />
              </Field>
              <Field label="Con otra medida" className="md:col-span-2">
                <Select value={r.scaling} disabled={readOnly} onChange={(e) => upd(r.key, { scaling: e.target.value as ItemScaling })}>
                  {Object.entries(itemScaling).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </Select>
              </Field>
              <div className="flex items-end justify-end md:col-span-1">
                {!readOnly && <Button size="icon" variant="ghost" aria-label="Quitar concepto" onClick={() => onChange(rows.filter((x) => x.key !== r.key))}><Trash2 className="h-4 w-4" /></Button>}
              </div>
              <Field label="Fecha del presupuesto" className="md:col-span-3">
                <Input type="date" value={r.budgetDate} disabled={readOnly} onChange={(e) => upd(r.key, { budgetDate: e.target.value })} />
              </Field>
              <Field label="Referencia del presupuesto" className="md:col-span-5">
                <Input value={r.budgetReference} disabled={readOnly} maxLength={120} placeholder="Folio, mensaje o nota del proveedor" onChange={(e) => upd(r.key, { budgetReference: e.target.value })} />
              </Field>
              <div className="flex items-end gap-2 md:col-span-4">
                {r.validationStatus === "FILE_PENDING_VALIDATION" && <StatusBadge label="Del archivo · por validar" tone="warning" />}
                {r.sourceReference && <span className="truncate text-xs text-stone" title={r.sourceReference}>{r.sourceReference}</span>}
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="flex justify-between border-t border-line px-4 py-3 text-sm">
        <span className="text-stone">{pending > 0 ? `${pending} concepto(s) pendiente(s)` : "Costo acumulado"}</span>
        <span className="num font-semibold text-coffee">{money(total)}</span>
      </div>
      <QuickSupplier open={creatingFor !== null} onOpenChange={(o) => !o && setCreatingFor(null)}
        onCreated={(sup) => { onSupplierCreated(); if (creatingFor) upd(creatingFor, { supplierId: String(sup.id) }); setCreatingFor(null); }} />
    </div>
  );
}

/** Alta rápida de proveedor (sólo nombre; los demás datos se completan después en Proveedores). */
function QuickSupplier({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; onCreated: (s: Supplier) => void }) {
  const [name, setName] = React.useState("");
  const create = useMutation({
    mutationFn: () => api<Supplier>("/suppliers", { method: "POST", body: { tradeName: name.trim() } }),
    onSuccess: (sup) => { toast.success("Proveedor registrado", { description: sup.tradeName }); setName(""); onCreated(sup); },
  });
  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Registrar proveedor" size="sm" description="Sólo el nombre; completa sus datos después en Proveedores."
      footer={<><Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button><Button loading={create.isPending} disabled={!name.trim()} onClick={() => create.mutate()}>Registrar</Button></>}>
      <Field label="Nombre del proveedor" required><Input value={name} autoFocus maxLength={150} onChange={(e) => setName(e.target.value)} /></Field>
    </Modal>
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

/** Lista de materiales tipo checklist: marcar = incluir en el producto, con su participación económica. */
export function MaterialChecklist({ materials, loading, selected, onChange, error, showPrices, showModes, canEditCost, costMethod, costItems }: {
  materials: Material[]; loading?: boolean; selected: Record<number, Selected>; onChange: (s: Record<number, Selected>) => void; error?: string; showPrices: boolean;
  showModes: boolean; canEditCost: boolean; costMethod: CostMethod; costItems: { key: string; label: string }[];
}) {
  const [q, setQ] = React.useState("");
  const [onlySelected, setOnlySelected] = React.useState(false);
  const norm = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const visible = materials.filter((m) => (!q || norm(m.name).includes(norm(q)) || norm(m.materialTypeName ?? "").includes(norm(q))) && (!onlySelected || selected[m.id]));
  const groups = new Map<string, Material[]>();
  visible.forEach((m) => { const k = m.materialTypeName ?? "Otros"; groups.set(k, [...(groups.get(k) ?? []), m]); });
  const count = Object.keys(selected).length;
  const defaultMode = (m: Material): MaterialCostMode => {
    if (costMethod === "MANUAL") return costItems.length > 0 ? "INCLUDED" : "INFORMATIVE";
    return m.costBasis === "PER_PRODUCT" || m.priceStatus === "PER_PRODUCT" ? "MANUAL" : "AUTOMATIC";
  };
  const toggle = (m: Material, on: boolean) => {
    const next = { ...selected };
    if (on) {
      const mode = defaultMode(m);
      next[m.id] = { quantity: mode === "AUTOMATIC" ? "1" : "", scaling: m.unitCode === "SRV" || m.unitCode === "JGO" ? "FIXED" : "LINEAR", mode, productCost: "",
        includedKey: mode === "INCLUDED" ? costItems[0]?.key ?? null : null };
    } else delete next[m.id];
    onChange(next);
  };
  const upd = (id: number, patch: Partial<Selected>) => onChange({ ...selected, [id]: { ...selected[id], ...patch } });
  const modes = Object.entries(materialCostMode).filter(([k]) => k !== "INCLUDED" || costMethod !== "AUTOMATIC");
  return (
    <Card title={`Materiales fijos (${count} seleccionados)`} description={showModes
      ? "Materiales que siempre lleva el mueble y no se eligen al cotizar (herrajes, hule espuma, piel fija…). Indica cómo participan en el costo: calculados, con importe propio, incluidos en un presupuesto o sólo informativos."
      : "Materiales que siempre lleva el mueble y no se eligen al cotizar. Los personalizables van en «Opciones personalizables»."}>
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3">
        <SearchInput value={q} onChange={setQ} placeholder="Buscar material o tipo" className="sm:w-72" />
        <Checkbox label="Mostrar sólo seleccionados" checked={onlySelected} onChange={(e) => setOnlySelected(e.target.checked)} />
      </div>
      {error && <div className="px-5 pt-3"><Alert tone="danger">{error}</Alert></div>}
      <div className="max-h-[560px] overflow-y-auto">
        {loading && <p className="p-5 text-sm text-stone">Cargando materiales…</p>}
        {!loading && visible.length === 0 && <p className="p-5 text-sm text-stone">No hay materiales que coincidan.</p>}
        {[...groups.entries()].map(([type, list]) => (
          <fieldset key={type} className="border-b border-line last:border-0">
            <legend className="eyebrow px-5 pt-3">{type}</legend>
            <ul className="divide-y divide-line/60">
              {list.map((m) => {
                const sel = selected[m.id];
                const notCounted = sel && costMethod === "MANUAL" && sel.mode === "AUTOMATIC";
                return (
                  <li key={m.id} className={cn("flex flex-wrap items-center gap-3 px-5 py-2.5", sel && "bg-sand/15")}>
                    <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                      <input type="checkbox" className="h-4 w-4 accent-[#402622]" checked={!!sel} onChange={(e) => toggle(m, e.target.checked)} aria-label={`Incluir ${m.name}`} />
                      <Thumb url={thumbOf(m.image)} alt={m.name} className="h-8 w-8" />
                      <span className="min-w-0">
                        <span className="block truncate text-sm">{m.name}</span>
                        <span className="text-xs text-stone">{unitName[m.unitCode] ?? m.unitCode}
                          {showPrices && m.priceStatus !== "PER_PRODUCT" && m.effectiveUnitPrice != null && ` · ${money(m.effectiveUnitPrice)}`}
                          {m.priceStatus === "PER_PRODUCT" && " · precio por mueble"}
                        </span>
                      </span>
                    </label>
                    {m.priceStatus === "PENDING" && (!sel || sel.mode === "AUTOMATIC") && <StatusBadge label={priceStatus.PENDING.label} tone="warning" />}
                    {sel && (
                      <div className="flex flex-wrap items-center gap-2">
                        {showModes && (
                          <Select value={sel.mode} className="w-60" aria-label={`Participación de ${m.name}`}
                            onChange={(e) => {
                              const mode = e.target.value as MaterialCostMode;
                              upd(m.id, { mode, includedKey: mode === "INCLUDED" ? sel.includedKey ?? costItems[0]?.key ?? null : null, quantity: mode === "AUTOMATIC" && !sel.quantity ? "1" : sel.quantity });
                            }}>
                            {modes.map(([k, l]) => <option key={k} value={k}>{l.label}</option>)}
                          </Select>
                        )}
                        {sel.mode === "MANUAL" && (canEditCost ? (
                          <div className="w-36"><CurrencyInput value={sel.productCost} placeholder="Pendiente" onChange={(e) => upd(m.id, { productCost: e.target.value })} aria-label={`Importe de ${m.name} en este mueble`} /></div>
                        ) : <span className="w-36 text-xs text-stone">Importe por mueble</span>)}
                        {sel.mode === "INCLUDED" && (
                          <Select value={sel.includedKey ?? ""} className="w-56" onChange={(e) => upd(m.id, { includedKey: e.target.value || null })} aria-label={`Presupuesto que incluye ${m.name}`}>
                            <option value="">Incluido en un presupuesto</option>
                            {costItems.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                          </Select>
                        )}
                        {sel.mode !== "MANUAL" && (
                          <>
                            <Input type="number" min={0.0001} step="0.0001" value={sel.quantity} placeholder={sel.mode === "AUTOMATIC" ? "" : "Opcional"}
                              onChange={(e) => upd(m.id, { quantity: e.target.value })} className="w-24" aria-label={`Cantidad de ${m.name}`} />
                            <span className="w-10 text-xs text-stone">{m.unitCode}</span>
                          </>
                        )}
                        {(sel.mode === "AUTOMATIC" || sel.mode === "MANUAL") && (
                          <Select value={sel.scaling} onChange={(e) => upd(m.id, { scaling: e.target.value as Scaling })} className="w-52" aria-label={`Escalado de ${m.name}`}>
                            {Object.entries(scalingLabel).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                          </Select>
                        )}
                        {notCounted && <span className="w-full text-xs text-warning">Con costos manuales este material no se suma. Usa «Mixto» para sumarlo.</span>}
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
