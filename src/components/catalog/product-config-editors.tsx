"use client";

import * as React from "react";
import { Lock, Plus, Trash2 } from "lucide-react";
import type { LaborConcept, Material, MaterialType, OptionKind, OptionPricing, Scaling, Supplier } from "@/types/api";
import { laborConcept, optionKind, optionPricing, scalingLabel, serviceType, unitName } from "@/lib/labels";
import { money } from "@/lib/format";
import { cn, toNumberOrNull } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Alert, Card, StatusBadge } from "@/components/ui/feedback";
import { Checkbox, CurrencyInput, Field, Input, Select } from "@/components/ui/field";
import { SearchInput } from "@/components/ui/data-table";
import { Thumb, thumbOf } from "./media";

// ======================================================================= mano de obra fija

export type LaborRow = { key: string; concept: LaborConcept; label: string; amount: string; supplierId: string; notes: string; pending?: boolean };

let seq = 0;
export const rowKey = () => `r${++seq}`;

/**
 * Mano de obra fija: carpintería, tapicería y otros conceptos con importe por mueble. El proveedor es opcional y
 * se guarda aparte del concepto (se muestra «Mano de obra de tapicería», no el nombre del tapicero).
 * Al cotizar estos importes quedan bloqueados.
 */
export function LaborEditor({ rows, onChange, suppliers, canEditAmounts, showAmounts, error }: {
  rows: LaborRow[]; onChange: (r: LaborRow[]) => void; suppliers: Supplier[]; canEditAmounts: boolean; showAmounts: boolean; error?: string;
}) {
  const used = new Set(rows.map((r) => r.concept));
  const upd = (key: string, patch: Partial<LaborRow>) => onChange(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const add = (concept: LaborConcept) => onChange([...rows, { key: rowKey(), concept, label: "", amount: "", supplierId: "", notes: "" }]);
  const total = rows.reduce((a, r) => a + (toNumberOrNull(r.amount) ?? 0), 0);
  const pending = rows.filter((r) => (showAmounts ? toNumberOrNull(r.amount) === null : r.pending)).length;
  const suggested = (c: LaborConcept) => suppliers.filter((s) => s.serviceType === c);
  return (
    <Card title="Mano de obra fija" description="Importes por mueble que no cambian al personalizar. Al cotizar quedan bloqueados.">
      <div className="space-y-3 p-5">
        {error && <Alert tone="danger">{error}</Alert>}
        {rows.length === 0 && <p className="text-sm text-stone">Sin mano de obra registrada.</p>}
        {rows.map((r) => (
          <div key={r.key} className="grid grid-cols-2 gap-3 rounded-xl border border-line bg-white p-3 md:grid-cols-12">
            <Field label="Concepto" className="col-span-2 md:col-span-3">
              <Select value={r.concept} onChange={(e) => upd(r.key, { concept: e.target.value as LaborConcept })}>
                {Object.entries(laborConcept).map(([k, l]) => <option key={k} value={k} disabled={k !== "OTHER" && k !== r.concept && used.has(k as LaborConcept)}>{l}</option>)}
              </Select>
            </Field>
            {r.concept === "OTHER" && (
              <Field label="Descripción" className="col-span-2 md:col-span-3"><Input value={r.label} maxLength={120} placeholder="Ej. Barnizado" onChange={(e) => upd(r.key, { label: e.target.value })} /></Field>
            )}
            <Field label="Importe por mueble" className="md:col-span-2" hint={!showAmounts ? (r.pending ? "Pendiente" : "Capturado") : undefined}>
              {canEditAmounts
                ? <CurrencyInput value={r.amount} placeholder="Pendiente" onChange={(e) => upd(r.key, { amount: e.target.value })} aria-label={`Importe de ${laborConcept[r.concept]}`} />
                : <div className="flex h-10 items-center gap-1.5 rounded-lg border border-line bg-ivory px-3 text-sm text-stone"><Lock className="h-3.5 w-3.5" />{showAmounts && r.amount ? money(Number(r.amount)) : "Sólo administración"}</div>}
            </Field>
            <Field label="Proveedor (opcional)" className={cn("col-span-2", r.concept === "OTHER" ? "md:col-span-3" : "md:col-span-4")}>
              <Select value={r.supplierId} onChange={(e) => upd(r.key, { supplierId: e.target.value })}>
                <option value="">Sin asignar</option>
                {suggested(r.concept).length > 0 && <optgroup label={`Servicio de ${laborConcept[r.concept].replace("Mano de obra de ", "")}`}>{suggested(r.concept).map((s) => <option key={s.id} value={s.id}>{s.tradeName}</option>)}</optgroup>}
                <optgroup label="Todos los proveedores">{suppliers.filter((s) => s.serviceType !== r.concept).map((s) => <option key={s.id} value={s.id}>{s.tradeName}{s.serviceType ? ` · ${serviceType[s.serviceType]}` : ""}</option>)}</optgroup>
              </Select>
            </Field>
            <div className="flex items-end justify-end md:col-span-1">
              <Button variant="ghost" size="icon" className="text-danger" aria-label="Quitar concepto" onClick={() => onChange(rows.filter((x) => x.key !== r.key))}><Trash2 className="h-4 w-4" /></Button>
            </div>
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-2">
          {(["CARPENTRY", "UPHOLSTERY"] as LaborConcept[]).filter((c) => !used.has(c)).map((c) => (
            <Button key={c} variant="outline" size="sm" onClick={() => add(c)}><Plus className="h-4 w-4" />{laborConcept[c]}</Button>
          ))}
          <Button variant="outline" size="sm" onClick={() => add("OTHER")}><Plus className="h-4 w-4" />Otro concepto</Button>
          <span className="flex-1" />
          {showAmounts && rows.length > 0 && (
            <span className="text-sm">Total de mano de obra: <b className="num text-coffee">{money(total)}</b>{pending > 0 && <span className="ml-2 text-xs text-warning">({pending} pendiente{pending > 1 ? "s" : ""})</span>}</span>
          )}
        </div>
      </div>
    </Card>
  );
}

// ======================================================================= opciones personalizables

export type OptionRow = {
  key: string; id?: number; kind: OptionKind; label: string; pricing: OptionPricing; quantity: string; scaling: Scaling;
  typeIds: number[]; restrict: boolean; materials: { materialId: number; productCost: string }[]; defaultMaterialId: string; required: boolean;
};

export const newOption = (kind: OptionKind, types: MaterialType[]): OptionRow => {
  const fabricTypes = types.filter((t) => t.active && /^tela/i.test(t.name)).map((t) => t.id);
  const woodTypes = types.filter((t) => t.active && /madera/i.test(t.name)).map((t) => t.id);
  return {
    key: rowKey(), kind, label: optionKind[kind].label, pricing: kind === "WOOD" ? "PER_PRODUCT" : "CONSUMPTION", quantity: kind === "FABRIC" ? "" : "1",
    scaling: "LINEAR", typeIds: kind === "FABRIC" ? fabricTypes : kind === "WOOD" ? woodTypes : [], restrict: kind === "WOOD", materials: [], defaultMaterialId: "", required: true,
  };
};

/** Materiales elegibles de la opción: los de la lista explícita o los activos de los tipos permitidos. */
export function eligible(o: OptionRow, materials: Material[]): Material[] {
  if (o.restrict || o.pricing === "PER_PRODUCT") {
    const ids = new Set(o.materials.map((m) => m.materialId));
    return materials.filter((m) => ids.has(m.id));
  }
  const types = new Set(o.typeIds);
  return materials.filter((m) => types.has(m.materialTypeId));
}

export function OptionsEditor({ rows, onChange, materials, types, canEditAmounts, showAmounts, error }: {
  rows: OptionRow[]; onChange: (r: OptionRow[]) => void; materials: Material[]; types: MaterialType[]; canEditAmounts: boolean; showAmounts: boolean; error?: string;
}) {
  const upd = (key: string, patch: Partial<OptionRow>) => onChange(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  return (
    <Card title="Opciones personalizables" description="Sólo las opciones que habilites aquí aparecerán al cotizar. La opción elegida sustituye a la predeterminada; nunca se suman dos telas.">
      <div className="space-y-4 p-5">
        {error && <Alert tone="danger">{error}</Alert>}
        {rows.length === 0 && <p className="text-sm text-stone">Este producto no tiene opciones personalizables: se cotiza tal cual.</p>}
        {rows.map((o) => <OptionCard key={o.key} o={o} upd={(p) => upd(o.key, p)} remove={() => onChange(rows.filter((x) => x.key !== o.key))}
          materials={materials} types={types} canEditAmounts={canEditAmounts} showAmounts={showAmounts} />)}
        <div className="flex flex-wrap gap-2">
          {(["FABRIC", "WOOD", "MATERIAL"] as OptionKind[]).map((k) => (
            <Button key={k} variant="outline" size="sm" onClick={() => onChange([...rows, { ...newOption(k, types), label: uniqueLabel(optionKind[k].label, rows) }])}>
              <Plus className="h-4 w-4" />{optionKind[k].label}
            </Button>
          ))}
        </div>
      </div>
    </Card>
  );
}

function uniqueLabel(base: string, rows: OptionRow[]) {
  const used = new Set(rows.map((r) => r.label.toLowerCase()));
  if (!used.has(base.toLowerCase())) return base;
  for (let i = 2; i < 20; i++) if (!used.has(`${base} ${i}`.toLowerCase())) return `${base} ${i}`;
  return base;
}

function OptionCard({ o, upd, remove, materials, types, canEditAmounts, showAmounts }: {
  o: OptionRow; upd: (p: Partial<OptionRow>) => void; remove: () => void; materials: Material[]; types: MaterialType[]; canEditAmounts: boolean; showAmounts: boolean;
}) {
  const [q, setQ] = React.useState("");
  const list = eligible(o, materials);
  const perProduct = o.pricing === "PER_PRODUCT";
  const explicit = o.restrict || perProduct;
  const typeById = new Map(types.map((t) => [t.id, t]));
  const unit = (() => {
    const def = materials.find((m) => String(m.id) === o.defaultMaterialId);
    if (def) return def.unitCode;
    return types.find((t) => o.typeIds.includes(t.id))?.defaultUnit ?? "";
  })();
  const norm = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const pool = materials.filter((m) => (o.typeIds.length === 0 || o.typeIds.includes(m.materialTypeId)) && (!q || norm(m.name).includes(norm(q))));
  const selected = new Set(o.materials.map((m) => m.materialId));
  const toggleMaterial = (id: number, on: boolean) => {
    const next = on ? [...o.materials, { materialId: id, productCost: "" }] : o.materials.filter((m) => m.materialId !== id);
    upd({ materials: next, defaultMaterialId: !on && o.defaultMaterialId === String(id) ? "" : o.defaultMaterialId });
  };
  const toggleType = (id: number, on: boolean) => upd({ typeIds: on ? [...o.typeIds, id] : o.typeIds.filter((t) => t !== id) });
  return (
    <div className="space-y-4 rounded-xl border border-line bg-white p-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-12">
        <Field label="Opción" className="md:col-span-3">
          <Select value={o.kind} onChange={(e) => upd({ kind: e.target.value as OptionKind })}>{Object.entries(optionKind).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select>
        </Field>
        <Field label="Nombre visible" className="md:col-span-3" hint="Ej. «Tela», «Tela del cojín»"><Input value={o.label} maxLength={80} onChange={(e) => upd({ label: e.target.value })} /></Field>
        <Field label="Cálculo" className="col-span-2 md:col-span-4" hint={optionPricing[o.pricing].help}>
          <Select value={o.pricing} onChange={(e) => upd({ pricing: e.target.value as OptionPricing })}>{Object.entries(optionPricing).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select>
        </Field>
        <div className="col-span-2 flex items-end justify-end md:col-span-2">
          <Button variant="ghost" size="sm" className="text-danger" onClick={remove}><Trash2 className="h-4 w-4" />Quitar</Button>
        </div>
        {!perProduct && (
          <>
            <Field label={`Consumo por mueble${unit ? ` (${unitName[unit] ?? unit})` : ""}`} className="md:col-span-3" hint={o.kind === "FABRIC" ? "Metros lineales de tela" : undefined}>
              <Input type="number" min={0.0001} step="0.01" value={o.quantity} placeholder="10" onChange={(e) => upd({ quantity: e.target.value })} />
            </Field>
            <Field label="Con medidas especiales" className="md:col-span-3">
              <Select value={o.scaling} onChange={(e) => upd({ scaling: e.target.value as Scaling })}>{Object.entries(scalingLabel).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
            </Field>
          </>
        )}
        <Field label="Material predeterminado" className="col-span-2 md:col-span-4" hint="Configuración base del producto.">
          <Select value={o.defaultMaterialId} onChange={(e) => upd({ defaultMaterialId: e.target.value })}>
            <option value="">Sin predeterminado</option>
            {list.map((m) => <option key={m.id} value={m.id}>{m.name}{m.materialTypeName ? ` · ${m.materialTypeName}` : ""}</option>)}
          </Select>
        </Field>
        <div className="col-span-2 flex items-end md:col-span-2">
          <Checkbox label="Obligatoria" checked={o.required} onChange={(e) => upd({ required: e.target.checked })} />
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium">Tipos de material permitidos</p>
        <div className="flex flex-wrap gap-2">
          {types.filter((t) => t.active).map((t) => (
            <label key={t.id} className={cn("flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs", o.typeIds.includes(t.id) ? "border-coffee bg-coffee text-ivory" : "border-line bg-ivory")}>
              <input type="checkbox" className="sr-only" checked={o.typeIds.includes(t.id)} onChange={(e) => toggleType(t.id, e.target.checked)} />
              {t.name}{showAmounts && t.bulkPricing && t.standardPrice != null && ` · ${money(t.standardPrice)}/${t.defaultUnit ?? ""}`}
            </label>
          ))}
        </div>
        {!perProduct && (
          <Checkbox label="Limitar a materiales específicos" description="Si no, se ofrecen todos los materiales activos de los tipos marcados (las telas nuevas aparecen solas)."
            checked={o.restrict} onChange={(e) => upd({ restrict: e.target.checked })} />
        )}
      </div>

      {explicit && (
        <div className="rounded-xl border border-line">
          <div className="flex flex-wrap items-center gap-3 border-b border-line px-3 py-2">
            <span className="text-sm font-medium">Materiales compatibles ({o.materials.length})</span>
            <SearchInput value={q} onChange={setQ} placeholder="Buscar material" className="sm:w-60" />
          </div>
          <ul className="max-h-72 divide-y divide-line/60 overflow-y-auto">
            {pool.length === 0 && <li className="p-3 text-sm text-stone">{o.typeIds.length ? "No hay materiales que coincidan." : "Marca primero los tipos de material permitidos."}</li>}
            {pool.map((m) => {
              const sel = o.materials.find((x) => x.materialId === m.id);
              return (
                <li key={m.id} className={cn("flex flex-wrap items-center gap-3 px-3 py-2", sel && "bg-sand/15")}>
                  <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                    <input type="checkbox" className="h-4 w-4 accent-[#402622]" checked={selected.has(m.id)} onChange={(e) => toggleMaterial(m.id, e.target.checked)} aria-label={`Compatible: ${m.name}`} />
                    <Thumb url={thumbOf(m.image)} alt={m.name} className="h-8 w-8" />
                    <span className="min-w-0"><span className="block truncate text-sm">{m.name}</span><span className="text-xs text-stone">{typeById.get(m.materialTypeId)?.name}</span></span>
                  </label>
                  {sel && perProduct && (canEditAmounts
                    ? <CurrencyInput value={sel.productCost} placeholder="Pendiente" className="w-36" aria-label={`Importe de ${m.name} en este mueble`}
                        onChange={(e) => upd({ materials: o.materials.map((x) => (x.materialId === m.id ? { ...x, productCost: e.target.value } : x)) })} />
                    : <span className="text-xs text-stone">{sel.productCost ? (showAmounts ? money(Number(sel.productCost)) : "Capturado") : "Importe pendiente"}</span>)}
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {!explicit && o.typeIds.length > 0 && (
        <p className="text-xs text-stone">{list.length} materiales disponibles al cotizar ({o.typeIds.map((t) => typeById.get(t)?.name).filter(Boolean).join(", ")}).
          {list.some((m) => m.priceStatus === "PENDING") && <> <StatusBadge label={`${list.filter((m) => m.priceStatus === "PENDING").length} con precio pendiente`} tone="warning" /></>}</p>
      )}
    </div>
  );
}
