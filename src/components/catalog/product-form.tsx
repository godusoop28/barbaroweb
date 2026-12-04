"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import type { CompositionPreview, CostBasis, Material, ProductDetail, Scaling } from "@/types/api";
import { adjustmentMethod, chargeMode, costBasisLabel, dimensionLabel, markupStrategy, priceStatus, referenceSource, scalingLabel, timeUnit, unitName } from "@/lib/labels";
import { money } from "@/lib/format";
import { cn, toNumberOrNull } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Alert, Card, StatusBadge } from "@/components/ui/feedback";
import { Checkbox, CurrencyInput, Field, Input, PercentageInput, Select, Textarea } from "@/components/ui/field";
import { SearchInput } from "@/components/ui/data-table";
import { useAllMaterials, useCategories } from "@/hooks/use-catalog";
import { useSession } from "@/providers/session";
import { Thumb } from "./media";

const s = (v?: number | null) => (v === undefined || v === null ? "" : String(v));
/** PER_PRODUCT: el carpintero da un precio por este mueble (no se calcula por cantidad). */
type Selected = { quantity: string; scaling: Scaling; costBasis: CostBasis; productCost: string };

type FormState = {
  baseCode: string; categoryId: string; active: boolean;
  timeValue: string; timeMax: string; timeUnit: string; internalNotes: string;
  dimensionUnit: string; length: string; width: string; height: string; diameter: string; specialDimensions: string;
  markupStrategy: string; markupPercent: string; packagingCost: string; packagingMode: string; freightCost: string; freightMode: string;
  customEnabled: boolean; referenceDimension: string; adjustmentMethod: string; referenceCostSource: string; supplierReferenceCost: string; customMin: string; customMax: string;
};

function initial(p?: ProductDetail): FormState {
  const c = p?.customDimensions;
  return {
    baseCode: p?.baseCode ?? "", categoryId: p ? String(p.categoryId) : "", active: p?.active ?? true,
    timeValue: s(p?.manufacturingTimeValue), timeMax: s(p?.manufacturingTimeMax), timeUnit: p?.manufacturingTimeUnit ?? "WEEKS", internalNotes: p?.internalNotes ?? "",
    dimensionUnit: p?.dimensionUnit ?? "cm", length: s(p?.length), width: s(p?.width), height: s(p?.height), diameter: s(p?.diameter), specialDimensions: p?.specialDimensions ?? "",
    markupStrategy: p?.markupStrategy ?? "", markupPercent: s(p?.markupPercent), packagingCost: s(p?.packagingCost), packagingMode: p?.packagingMode ?? "IN_COST",
    freightCost: s(p?.freightCost), freightMode: p?.freightMode ?? "IN_COST",
    customEnabled: c?.enabled ?? false, referenceDimension: c?.referenceDimension ?? "LENGTH", adjustmentMethod: c?.adjustmentMethod ?? "PROPORTIONAL",
    referenceCostSource: c?.referenceCostSource ?? "MATERIALS", supplierReferenceCost: s(c?.supplierReferenceCost), customMin: s(c?.minMeasure), customMax: s(c?.maxMeasure),
  };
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
  const [v, setV] = React.useState<FormState>(() => initial(product));
  const [selected, setSelected] = React.useState<Record<number, Selected>>(() =>
    Object.fromEntries((product?.materials ?? []).map((m) => [m.materialId, {
      quantity: m.quantity != null ? String(m.quantity) : "1", scaling: m.scaling, costBasis: m.costBasis ?? "PER_UNIT",
      productCost: m.productCost != null ? String(m.productCost) : "",
    }])));
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [dirty, setDirty] = React.useState(false);
  const set = <K extends keyof FormState>(k: K, value: FormState[K]) => { setV((x) => ({ ...x, [k]: value })); setDirty(true); };

  React.useEffect(() => {
    if (product || !v.categoryId) return;
    api<{ code: string }>("/products/next-code", { query: { categoryId: v.categoryId } }).then((r) => setV((x) => ({ ...x, baseCode: r.code }))).catch(() => undefined);
  }, [v.categoryId, product]);

  const composition = Object.entries(selected).map(([id, x]) => x.costBasis === "PER_PRODUCT"
    ? { materialId: Number(id), quantity: null, scaling: x.scaling, costBasis: x.costBasis, productCost: toNumberOrNull(x.productCost) }
    : { materialId: Number(id), quantity: toNumberOrNull(x.quantity), scaling: x.scaling, costBasis: x.costBasis, productCost: null });
  const previewBody = useDebounced(JSON.stringify({
    productId: product?.id ?? null, materials: composition.filter((c) => c.costBasis === "PER_PRODUCT" || (c.quantity && c.quantity > 0)),
    packagingCost: toNumberOrNull(v.packagingCost), packagingMode: v.packagingMode, freightCost: toNumberOrNull(v.freightCost), freightMode: v.freightMode,
    markupStrategy: v.markupStrategy || null, markupPercent: toNumberOrNull(v.markupPercent),
  }));
  const preview = useQuery({
    queryKey: ["composition-preview", previewBody], enabled: canSeeCosts && composition.length > 0, placeholderData: (p) => p,
    queryFn: () => api<CompositionPreview>("/pricing/composition-preview", { method: "POST", body: JSON.parse(previewBody) }),
  });

  const save = useMutation({
    mutationFn: () => {
      const local: Record<string, string> = {};
      if (!v.categoryId) local.categoryId = "Selecciona la categoría.";
      if (composition.some((c) => c.costBasis === "PER_UNIT" && (!c.quantity || c.quantity <= 0))) local.materials = "Indica una cantidad mayor a cero para cada material seleccionado.";
      if (v.timeMax && v.timeValue && Number(v.timeMax) < Number(v.timeValue)) local.manufacturingTimeMax = "El máximo debe ser mayor o igual al tiempo mínimo.";
      if (Object.keys(local).length) { setErrors(local); throw new ApiError(400, "Revisa los campos marcados."); }
      const body = {
        baseCode: v.baseCode || null, categoryId: Number(v.categoryId), active: v.active,
        manufacturingTimeValue: toNumberOrNull(v.timeValue), manufacturingTimeMax: toNumberOrNull(v.timeMax), manufacturingTimeUnit: v.timeValue ? v.timeUnit : null,
        internalNotes: v.internalNotes || null, dimensionUnit: v.dimensionUnit, length: toNumberOrNull(v.length), width: toNumberOrNull(v.width),
        height: toNumberOrNull(v.height), diameter: toNumberOrNull(v.diameter), specialDimensions: v.specialDimensions || null,
        ...(canPrice ? {
          markupStrategy: v.markupStrategy || null, markupPercent: toNumberOrNull(v.markupPercent), packagingCost: toNumberOrNull(v.packagingCost), packagingMode: v.packagingMode,
          freightCost: toNumberOrNull(v.freightCost), freightMode: v.freightMode,
        } : {}),
        customDimensionsEnabled: v.customEnabled,
        referenceDimension: v.customEnabled ? v.referenceDimension : null,
        adjustmentMethod: v.customEnabled ? v.adjustmentMethod : null,
        referenceCostSource: v.customEnabled ? v.referenceCostSource : null,
        ...(canPrice ? { supplierReferenceCost: v.customEnabled && v.referenceCostSource === "SUPPLIER" ? toNumberOrNull(v.supplierReferenceCost) : null } : {}),
        customMinMeasure: v.customEnabled ? toNumberOrNull(v.customMin) : null, customMaxMeasure: v.customEnabled ? toNumberOrNull(v.customMax) : null,
        materials: composition, version: product?.version,
      };
      return product ? api<ProductDetail>(`/products/${product.id}`, { method: "PATCH", body }) : api<ProductDetail>("/products", { method: "POST", body });
    },
    meta: { silent: true },
    onSuccess: (p) => {
      qc.invalidateQueries({ queryKey: ["products"] });
      qc.setQueryData(["product", p.id], p);
      toast.success(product ? "Producto actualizado" : "Producto creado", { description: p.baseCode });
      router.push(`/productos/${p.id}`);
    },
    onError: (e: ApiError) => {
      if (e.fieldErrors?.length) setErrors(Object.fromEntries(e.fieldErrors.map((f) => [f.field, f.message])));
      toast.error("No se pudo guardar", { description: e.message });
    },
  });

  const unit = v.dimensionUnit;
  const refKey = ({ LENGTH: "length", WIDTH: "width", HEIGHT: "height", DIAMETER: "diameter" } as const)[v.referenceDimension as "LENGTH"];

  return (
    <form onSubmit={(e) => { e.preventDefault(); setErrors({}); save.mutate(); }} className="space-y-5" noValidate>
      <Card title="Información general">
        <div className="grid gap-4 p-5 md:grid-cols-3">
          <Field label="Código" required error={errors.baseCode} hint={product ? "Cambiarlo no altera cotizaciones ya emitidas." : "Se sugiere por categoría; puedes conservar el código del catálogo."}>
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
          <Field label="Observaciones internas" className="md:col-span-3"><Textarea rows={2} value={v.internalNotes} onChange={(e) => set("internalNotes", e.target.value)} /></Field>
        </div>
      </Card>

      <Card title="Medidas" description="Captura sólo las que apliquen.">
        <div className="grid grid-cols-2 gap-4 p-5 md:grid-cols-5">
          <Field label="Unidad"><Select value={v.dimensionUnit} onChange={(e) => set("dimensionUnit", e.target.value)}><option value="cm">cm</option><option value="m">m</option><option value="mm">mm</option><option value="in">pulgadas</option></Select></Field>
          {(["length", "width", "height", "diameter"] as const).map((k) => (
            <Field key={k} label={{ length: "Largo", width: "Ancho", height: "Alto", diameter: "Diámetro" }[k]} error={errors[k]}>
              <Input type="number" step="0.01" min={0} value={v[k]} onChange={(e) => set(k, e.target.value)} />
            </Field>
          ))}
          <Field label="Nota de medidas" className="col-span-2 md:col-span-5" hint="Ej. «Disponible en otras medidas bajo pedido»"><Input value={v.specialDimensions} onChange={(e) => set("specialDimensions", e.target.value)} /></Field>
        </div>
      </Card>

      <MaterialChecklist materials={materials.data ?? []} loading={materials.isLoading} selected={selected} error={errors.materials}
        onChange={(next) => { setSelected(next); setDirty(true); }} showPrices={canSeeCosts} canEditCost={canPrice} />

      {canPrice ? (
        <Card title="Ganancia, embalaje y flete" description="Vacío = usa la estrategia de la configuración general.">
          <div className="grid gap-4 p-5 md:grid-cols-3">
            <Field label="Estrategia de ganancia">
              <Select value={v.markupStrategy} onChange={(e) => set("markupStrategy", e.target.value)}><option value="">Usar configuración general</option>{Object.entries(markupStrategy).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
            </Field>
            <Field label="Porcentaje" error={errors.markupPercent} hint={v.markupStrategy === "MARGIN_ON_SALE" ? "Margen sobre el precio de venta (menor a 100%)." : "Incremento sobre el costo."}>
              <PercentageInput value={v.markupPercent} disabled={!v.markupStrategy} onChange={(e) => set("markupPercent", e.target.value)} />
            </Field>
            <span className="hidden md:block" />
            <Field label="Costo de embalaje" error={errors.packagingCost}><CurrencyInput value={v.packagingCost} onChange={(e) => set("packagingCost", e.target.value)} /></Field>
            <Field label="Embalaje se maneja como" className="md:col-span-2"><Select value={v.packagingMode} onChange={(e) => set("packagingMode", e.target.value)}>{Object.entries(chargeMode).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
            <Field label="Costo de flete" error={errors.freightCost}><CurrencyInput value={v.freightCost} onChange={(e) => set("freightCost", e.target.value)} /></Field>
            <Field label="Flete se maneja como" className="md:col-span-2"><Select value={v.freightMode} onChange={(e) => set("freightMode", e.target.value)}>{Object.entries(chargeMode).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
          </div>
        </Card>
      ) : (
        <Alert tone="info">La estrategia de ganancia, el embalaje y el flete los define una persona con permiso para administrar precios.</Alert>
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
                      <span><span className="block text-sm font-medium">{m.label}</span><span className="text-xs text-stone">{m.help}</span></span>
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

      {canSeeCosts && composition.length > 0 && preview.data && (
        <Card title="Vista previa del precio" description="Calculada con las medidas originales y los precios vigentes de los materiales. No incluye IVA.">
          <div className="grid gap-4 p-5 sm:grid-cols-4">
            <Metric label="Materiales" value={preview.data.materialsCount} />
            <Metric label="Costo de materiales" value={money(preview.data.materialsCost)} />
            <Metric label="Costo total" value={money(preview.data.totalCost)} />
            <Metric label="Precio sugerido" value={preview.data.valid ? money(preview.data.unitPrice) : "Pendiente"} strong />
          </div>
          {!preview.data.valid && <div className="px-5 pb-5"><Alert tone="warning"><ul className="list-disc pl-5">{preview.data.errors.map((e, i) => <li key={i}>{e.message}</li>)}</ul></Alert></div>}
        </Card>
      )}

      <div className="sticky bottom-0 -mx-4 flex justify-end gap-2 border-t border-line bg-ivory/95 px-4 py-3 backdrop-blur md:-mx-8 md:px-8">
        <Button variant="outline" onClick={() => router.back()}>Cancelar</Button>
        <Button type="submit" loading={save.isPending} disabled={!!product && !dirty}>{product ? "Guardar cambios" : "Crear producto"}</Button>
      </div>
    </form>
  );
}

function Metric({ label, value, strong }: { label: string; value: React.ReactNode; strong?: boolean }) {
  return (
    <div className="rounded-xl border border-line bg-white px-4 py-3">
      <p className="text-xs text-stone">{label}</p>
      <p className={cn("num mt-1", strong ? "text-lg font-semibold text-coffee" : "text-base")}>{value}</p>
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
    <Card title={`Materiales (${count} seleccionados)`}
      description="Marca los materiales que lleva el producto. Madera y carpintería llevan el precio que da el carpintero por este mueble; los demás, la cantidad que consume.">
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
                      <Thumb url={m.image?.url} alt={m.name} className="h-8 w-8" />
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
