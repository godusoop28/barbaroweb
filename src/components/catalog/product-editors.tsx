"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { money } from "@/lib/format";
import { componentType } from "@/lib/labels";
import type { Attribute, PricingOverride, ProductDetail, Variant, Page } from "@/types/api";
import { toNumberOrNull } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Checkbox, CurrencyInput, Field, Input, Select } from "@/components/ui/field";
import { Alert, EmptyState, StatusBadge } from "@/components/ui/feedback";
import { ConfirmDialog, Modal } from "@/components/ui/overlay";
import { useAllSuppliers, useAttributes, useUnits } from "@/hooks/use-catalog";
import { useSession } from "@/providers/session";
import { FileUploader, Thumb } from "./media";

function useSaver(product: ProductDetail, path: string, success: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: unknown) => api<ProductDetail>(`/products/${product.id}${path}`, { method: "PUT", body }),
    onSuccess: (p) => { qc.setQueryData(["product", p.id], p); qc.invalidateQueries({ queryKey: ["configurator", p.id] }); toast.success(success); },
  });
}

function EditorFooter({ onSave, loading, dirty, onReset }: { onSave: () => void; loading: boolean; dirty: boolean; onReset: () => void }) {
  return (
    <div className="flex justify-end gap-2 border-t border-line px-5 py-3">
      <Button variant="ghost" disabled={!dirty || loading} onClick={onReset}>Descartar</Button>
      <Button onClick={onSave} loading={loading} disabled={!dirty}>Guardar</Button>
    </div>
  );
}

// ======================================================================= tamaños
type SizeRow = { id?: number; code: string; name: string; baseCost: string; fixedPrice: string; length: string; width: string; height: string; depth: string; diameter: string; active: boolean };
const sv = (v?: number | null) => (v == null ? "" : String(v));

export function SizesEditor({ product, editable }: { product: ProductDetail; editable: boolean }) {
  const { can } = useSession();
  const canPrice = can("PRICING_MANAGE");
  const init = (): SizeRow[] => product.sizes.map((s) => ({ id: s.id, code: s.code, name: s.name, baseCost: sv(s.baseCost), fixedPrice: sv(s.fixedPrice), length: sv(s.length), width: sv(s.width), height: sv(s.height), depth: sv(s.depth), diameter: sv(s.diameter), active: s.active }));
  const [rows, setRows] = React.useState<SizeRow[]>(init);
  const [dirty, setDirty] = React.useState(false);
  React.useEffect(() => { setRows(init()); setDirty(false); }, [product]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = useSaver(product, "/sizes", "Tamaños guardados");
  const upd = (i: number, k: keyof SizeRow, v: string | boolean) => { setRows((r) => r.map((x, j) => (j === i ? { ...x, [k]: v } : x))); setDirty(true); };
  return (
    <div>
      <div className="space-y-3 p-5">
        <p className="text-sm text-stone">Tamaños comerciales del modelo (ej. 2 plazas, 3 plazas, Queen). Cada tamaño puede tener su propio costo base{product.pricingMode === "FIXED_PRICE" ? " o precio fijo" : ""} y medidas.</p>
        {rows.length === 0 && <EmptyState title="Tamaño único" description="Este producto no tiene variantes de tamaño." />}
        {rows.map((r, i) => (
          <div key={r.id ?? `n${i}`} className="grid grid-cols-2 gap-3 rounded-xl border border-line bg-white p-3 md:grid-cols-12">
            <Field label="Código" className="md:col-span-1"><Input value={r.code} disabled={!editable} onChange={(e) => upd(i, "code", e.target.value.toUpperCase())} className="num" maxLength={10} /></Field>
            <Field label="Nombre" className="md:col-span-3"><Input value={r.name} disabled={!editable} onChange={(e) => upd(i, "name", e.target.value)} /></Field>
            {product.costsVisible && <Field label="Costo base" className="md:col-span-2"><CurrencyInput value={r.baseCost} disabled={!editable || !canPrice} onChange={(e) => upd(i, "baseCost", e.target.value)} /></Field>}
            {product.pricingMode === "FIXED_PRICE" && <Field label="Precio fijo" className="md:col-span-2"><CurrencyInput value={r.fixedPrice} disabled={!editable || !canPrice} onChange={(e) => upd(i, "fixedPrice", e.target.value)} /></Field>}
            {(["length", "height", "depth", "diameter"] as const).map((k) => (
              <Field key={k} label={{ length: "Largo", height: "Alto", depth: "Prof.", diameter: "Diám." }[k]} className="md:col-span-1">
                <Input type="number" min={0} value={r[k]} disabled={!editable} onChange={(e) => upd(i, k, e.target.value)} />
              </Field>
            ))}
            <div className="col-span-2 flex items-end justify-between gap-2 md:col-span-12">
              <Checkbox label="Disponible" checked={r.active} disabled={!editable} onChange={(e) => upd(i, "active", e.target.checked)} />
              {editable && <Button variant="ghost" size="sm" className="text-danger" onClick={() => { setRows((x) => x.filter((_, j) => j !== i)); setDirty(true); }}><Trash2 className="h-4 w-4" />Quitar</Button>}
            </div>
          </div>
        ))}
        {editable && <Button variant="outline" size="sm" onClick={() => { setRows((r) => [...r, { code: "", name: "", baseCost: "", fixedPrice: "", length: "", width: "", height: "", depth: "", diameter: "", active: true }]); setDirty(true); }}><Plus className="h-4 w-4" />Agregar tamaño</Button>}
        {editable && <p className="text-xs text-stone">Un tamaño con historial (usado en cotizaciones) no se elimina: se desactiva automáticamente.</p>}
      </div>
      {editable && <EditorFooter dirty={dirty} loading={save.isPending} onReset={() => { setRows(init()); setDirty(false); }}
        onSave={() => save.mutate({ sizes: rows.map((r) => ({ id: r.id ?? null, code: r.code, name: r.name, baseCost: toNumberOrNull(r.baseCost), fixedPrice: toNumberOrNull(r.fixedPrice), length: toNumberOrNull(r.length), width: toNumberOrNull(r.width), height: toNumberOrNull(r.height), depth: toNumberOrNull(r.depth), diameter: toNumberOrNull(r.diameter), active: r.active })) })} />}
    </div>
  );
}

// ======================================================================= características
type AttrRow = { attributeId: number; required: boolean; defaultOptionId: number | null; options: Record<number, boolean> };

export function AttributesEditor({ product, editable }: { product: ProductDetail; editable: boolean }) {
  const all = useAttributes();
  const init = (): AttrRow[] => product.attributes.map((a) => ({ attributeId: a.attributeId, required: a.required, defaultOptionId: a.defaultOptionId ?? null, options: Object.fromEntries(a.options.map((o) => [o.optionId, o.active])) }));
  const [rows, setRows] = React.useState<AttrRow[]>(init);
  const [dirty, setDirty] = React.useState(false);
  const [adding, setAdding] = React.useState("");
  React.useEffect(() => { setRows(init()); setDirty(false); }, [product]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = useSaver(product, "/attributes", "Características guardadas");
  const byId = new Map((all.data ?? []).map((a) => [a.id, a]));
  const set = (i: number, patch: Partial<AttrRow>) => { setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x))); setDirty(true); };
  const move = (i: number, d: number) => { setRows((r) => { const c = [...r]; const t = c[i]; c[i] = c[i + d]; c[i + d] = t; return c; }); setDirty(true); };
  const available = (all.data ?? []).filter((a) => a.active && !rows.some((r) => r.attributeId === a.id));
  return (
    <div>
      <div className="space-y-3 p-5">
        <p className="text-sm text-stone">Elige qué características aplican a este mueble y qué opciones se permiten. El orden define el orden del código de configuración.</p>
        {rows.map((r, i) => {
          const a: Attribute | undefined = byId.get(r.attributeId);
          if (!a) return null;
          return (
            <div key={r.attributeId} className="rounded-xl border border-line bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-medium">{i + 1}. {a.name} <span className="num text-xs text-stone">({a.code})</span></p>
                  <p className="text-xs text-stone">{a.affectsPrice ? "Afecta el precio: cada opción necesita una regla" : "No afecta el precio"}</p>
                </div>
                {editable && (
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Subir">↑</Button>
                    <Button variant="ghost" size="sm" disabled={i === rows.length - 1} onClick={() => move(i, 1)} aria-label="Bajar">↓</Button>
                    <Button variant="ghost" size="sm" className="text-danger" onClick={() => { setRows((x) => x.filter((_, j) => j !== i)); setDirty(true); }}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                )}
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {a.options.map((o) => (
                  <label key={o.id} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm">
                    <input type="checkbox" className="accent-[#402622]" disabled={!editable} checked={r.options[o.id] !== undefined}
                      onChange={(e) => { const opts = { ...r.options }; if (e.target.checked) opts[o.id] = true; else delete opts[o.id]; set(i, { options: opts, defaultOptionId: !e.target.checked && r.defaultOptionId === o.id ? null : r.defaultOptionId }); }} />
                    <span className="flex-1">{o.name}{!o.active && <span className="text-xs text-stone"> (inactiva)</span>}</span>
                    {r.options[o.id] !== undefined && (
                      <button type="button" disabled={!editable} onClick={() => set(i, { defaultOptionId: o.id })} title="Opción predeterminada" aria-label={`Hacer ${o.name} predeterminada`}
                        className={r.defaultOptionId === o.id ? "text-taupe" : "text-line hover:text-sand"}><Star className="h-4 w-4" fill={r.defaultOptionId === o.id ? "currentColor" : "none"} /></button>
                    )}
                  </label>
                ))}
              </div>
              <div className="mt-3"><Checkbox label="Obligatoria al cotizar" checked={r.required} disabled={!editable} onChange={(e) => set(i, { required: e.target.checked })} /></div>
            </div>
          );
        })}
        {rows.length === 0 && <EmptyState title="Sin características" description="Agrega madera, tapicería, acabados u otras características." />}
        {editable && available.length > 0 && (
          <div className="flex gap-2">
            <Select value={adding} onChange={(e) => setAdding(e.target.value)} className="max-w-xs" aria-label="Característica por agregar">
              <option value="">Agregar característica…</option>
              {available.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </Select>
            <Button variant="outline" disabled={!adding} onClick={() => {
              const a = byId.get(Number(adding))!;
              setRows((r) => [...r, { attributeId: a.id, required: true, defaultOptionId: null, options: Object.fromEntries(a.options.filter((o) => o.active).map((o) => [o.id, true])) }]);
              setAdding(""); setDirty(true);
            }}><Plus className="h-4 w-4" />Agregar</Button>
          </div>
        )}
      </div>
      {editable && <EditorFooter dirty={dirty} loading={save.isPending} onReset={() => { setRows(init()); setDirty(false); }}
        onSave={() => {
          const empty = rows.find((r) => Object.keys(r.options).length === 0);
          if (empty) return toast.error(`Selecciona al menos una opción para ${byId.get(empty.attributeId)?.name}.`);
          save.mutate({ attributes: rows.map((r) => ({ attributeId: r.attributeId, required: r.required, defaultOptionId: r.defaultOptionId, options: Object.entries(r.options).map(([id, active]) => ({ optionId: Number(id), active })) })) });
        }} />}
    </div>
  );
}

// ======================================================================= consumos
type ConsRow = { sizeId: string; attributeId: string; quantity: string; unitCode: string; includedInBase: boolean; standardOptionId: string; notes: string };

export function ConsumptionsEditor({ product, editable }: { product: ProductDetail; editable: boolean }) {
  const units = useUnits();
  const init = (): ConsRow[] => product.consumptions.map((c) => ({ sizeId: c.sizeId ? String(c.sizeId) : "", attributeId: String(c.attributeId), quantity: String(c.quantity), unitCode: c.unitCode, includedInBase: c.includedInBase, standardOptionId: c.standardOptionId ? String(c.standardOptionId) : "", notes: c.notes ?? "" }));
  const [rows, setRows] = React.useState<ConsRow[]>(init);
  const [dirty, setDirty] = React.useState(false);
  React.useEffect(() => { setRows(init()); setDirty(false); }, [product]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = useSaver(product, "/consumptions", "Consumos guardados");
  const upd = (i: number, patch: Partial<ConsRow>) => { setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x))); setDirty(true); };
  return (
    <div>
      <div className="space-y-3 p-5">
        <Alert tone="info" title="¿Para qué sirve?">Indica cuánto material usa cada característica (ej. 11 metros de tela en 3 plazas). Si el costo base ya incluye el material estándar, márcalo: así las mejoras sólo suman la diferencia y nunca se cobra dos veces.</Alert>
        {rows.map((r, i) => {
          const attr = product.attributes.find((a) => String(a.attributeId) === r.attributeId);
          return (
            <div key={i} className="grid grid-cols-2 gap-3 rounded-xl border border-line bg-white p-3 md:grid-cols-12">
              <Field label="Característica" className="md:col-span-3">
                <Select value={r.attributeId} disabled={!editable} onChange={(e) => upd(i, { attributeId: e.target.value, standardOptionId: "" })}>
                  <option value="">Selecciona…</option>{product.attributes.map((a) => <option key={a.attributeId} value={a.attributeId}>{a.attributeName}</option>)}
                </Select>
              </Field>
              <Field label="Tamaño" className="md:col-span-2">
                <Select value={r.sizeId} disabled={!editable} onChange={(e) => upd(i, { sizeId: e.target.value })}>
                  <option value="">Todos</option>{product.sizes.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </Select>
              </Field>
              <Field label="Cantidad" className="md:col-span-2"><Input type="number" step="0.01" min={0} value={r.quantity} disabled={!editable} onChange={(e) => upd(i, { quantity: e.target.value })} /></Field>
              <Field label="Unidad" className="md:col-span-2">
                <Select value={r.unitCode} disabled={!editable} onChange={(e) => upd(i, { unitCode: e.target.value })}>{units.data?.map((u) => <option key={u.code} value={u.code}>{u.name}</option>)}</Select>
              </Field>
              <Field label="Material estándar" className="md:col-span-3">
                <Select value={r.standardOptionId} disabled={!editable} onChange={(e) => upd(i, { standardOptionId: e.target.value })}>
                  <option value="">Ninguno</option>{attr?.options.map((o) => <option key={o.optionId} value={o.optionId}>{o.name}</option>)}
                </Select>
              </Field>
              <div className="col-span-2 flex items-center justify-between md:col-span-12">
                <Checkbox label="El costo base ya incluye el material estándar" checked={r.includedInBase} disabled={!editable} onChange={(e) => upd(i, { includedInBase: e.target.checked })} />
                {editable && <Button variant="ghost" size="sm" className="text-danger" onClick={() => { setRows((x) => x.filter((_, j) => j !== i)); setDirty(true); }}><Trash2 className="h-4 w-4" /></Button>}
              </div>
            </div>
          );
        })}
        {rows.length === 0 && <p className="text-sm text-stone">Sin consumos registrados.</p>}
        {editable && product.attributes.length > 0 && <Button variant="outline" size="sm" onClick={() => { setRows((r) => [...r, { sizeId: "", attributeId: "", quantity: "", unitCode: units.data?.[1]?.code ?? "ML", includedInBase: true, standardOptionId: "", notes: "" }]); setDirty(true); }}><Plus className="h-4 w-4" />Agregar consumo</Button>}
      </div>
      {editable && <EditorFooter dirty={dirty} loading={save.isPending} onReset={() => { setRows(init()); setDirty(false); }}
        onSave={() => save.mutate({ consumptions: rows.map((r) => ({ sizeId: r.sizeId ? Number(r.sizeId) : null, attributeId: Number(r.attributeId), quantity: Number(r.quantity), unitCode: r.unitCode, includedInBase: r.includedInBase, standardOptionId: r.standardOptionId ? Number(r.standardOptionId) : null, notes: r.notes || null })) })} />}
    </div>
  );
}

// ======================================================================= componentes de costo
export function ComponentsEditor({ product }: { product: ProductDetail }) {
  const { can } = useSession();
  const editable = can("PRICING_MANAGE");
  const init = () => product.components.map((c) => ({ componentType: c.componentType, name: c.name, cost: String(c.cost) }));
  const [rows, setRows] = React.useState(init);
  const [dirty, setDirty] = React.useState(false);
  React.useEffect(() => { setRows(init()); setDirty(false); }, [product]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = useSaver(product, "/components", "Desglose guardado");
  const sum = rows.reduce((a, r) => a + (Number(r.cost) || 0), 0);
  return (
    <div>
      <div className="space-y-3 p-5">
        <p className="text-sm text-stone">Desglose opcional del costo base. Permite reglas como «+15% sólo sobre la madera».</p>
        {rows.map((r, i) => (
          <div key={i} className="grid grid-cols-2 gap-3 md:grid-cols-12">
            <Field label="Componente" className="md:col-span-4"><Select value={r.componentType} disabled={!editable} onChange={(e) => { setRows((x) => x.map((y, j) => j === i ? { ...y, componentType: e.target.value } : y)); setDirty(true); }}>{Object.entries(componentType).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
            <Field label="Descripción" className="md:col-span-4"><Input value={r.name} disabled={!editable} onChange={(e) => { setRows((x) => x.map((y, j) => j === i ? { ...y, name: e.target.value } : y)); setDirty(true); }} /></Field>
            <Field label="Costo" className="md:col-span-3"><CurrencyInput value={r.cost} disabled={!editable} onChange={(e) => { setRows((x) => x.map((y, j) => j === i ? { ...y, cost: e.target.value } : y)); setDirty(true); }} /></Field>
            {editable && <div className="flex items-end md:col-span-1"><Button variant="ghost" size="icon" className="text-danger" aria-label="Quitar" onClick={() => { setRows((x) => x.filter((_, j) => j !== i)); setDirty(true); }}><Trash2 className="h-4 w-4" /></Button></div>}
          </div>
        ))}
        <p className="text-sm">Suma de componentes: <b className="num">{money(sum)}</b> {product.baseCost != null && <span className="text-stone">· costo base {money(product.baseCost)}</span>}</p>
        {editable && <Button variant="outline" size="sm" onClick={() => { setRows((r) => [...r, { componentType: "WOOD", name: "", cost: "" }]); setDirty(true); }}><Plus className="h-4 w-4" />Agregar componente</Button>}
      </div>
      {editable && <EditorFooter dirty={dirty} loading={save.isPending} onReset={() => { setRows(init()); setDirty(false); }}
        onSave={() => save.mutate({ components: rows.map((r) => ({ componentType: r.componentType, name: r.name || componentType[r.componentType], cost: Number(r.cost) || 0 })) })} />}
    </div>
  );
}

// ======================================================================= restricciones
export function ConstraintsEditor({ product, editable }: { product: ProductDetail; editable: boolean }) {
  const init = () => product.constraints.map((c) => ({ optionAId: String(c.optionAId), optionBId: c.optionBId ? String(c.optionBId) : "", sizeId: c.sizeId ? String(c.sizeId) : "", reason: c.reason }));
  const [rows, setRows] = React.useState(init);
  const [dirty, setDirty] = React.useState(false);
  React.useEffect(() => { setRows(init()); setDirty(false); }, [product]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = useSaver(product, "/constraints", "Combinaciones restringidas guardadas");
  const options = product.attributes.flatMap((a) => a.options.map((o) => ({ id: o.optionId, label: `${a.attributeName}: ${o.name}` })));
  const upd = (i: number, k: string, v: string) => { setRows((r) => r.map((x, j) => (j === i ? { ...x, [k]: v } : x))); setDirty(true); };
  return (
    <div>
      <div className="space-y-3 p-5">
        <p className="text-sm text-stone">Combinaciones que no se pueden fabricar. El configurador y la API las bloquean con el motivo indicado.</p>
        {rows.map((r, i) => (
          <div key={i} className="grid grid-cols-1 gap-3 rounded-xl border border-line bg-white p-3 md:grid-cols-12">
            <Field label="Opción" className="md:col-span-3"><Select value={r.optionAId} disabled={!editable} onChange={(e) => upd(i, "optionAId", e.target.value)}><option value="">Selecciona…</option>{options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</Select></Field>
            <Field label="No combina con la opción" className="md:col-span-3"><Select value={r.optionBId} disabled={!editable} onChange={(e) => upd(i, "optionBId", e.target.value)}><option value="">—</option>{options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</Select></Field>
            <Field label="…o con el tamaño" className="md:col-span-2"><Select value={r.sizeId} disabled={!editable} onChange={(e) => upd(i, "sizeId", e.target.value)}><option value="">—</option>{product.sizes.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
            <Field label="Motivo" className="md:col-span-3"><Input value={r.reason} disabled={!editable} onChange={(e) => upd(i, "reason", e.target.value)} /></Field>
            {editable && <div className="flex items-end md:col-span-1"><Button variant="ghost" size="icon" className="text-danger" aria-label="Quitar" onClick={() => { setRows((x) => x.filter((_, j) => j !== i)); setDirty(true); }}><Trash2 className="h-4 w-4" /></Button></div>}
          </div>
        ))}
        {rows.length === 0 && <p className="text-sm text-stone">Todas las combinaciones están permitidas.</p>}
        {editable && <Button variant="outline" size="sm" onClick={() => { setRows((r) => [...r, { optionAId: "", optionBId: "", sizeId: "", reason: "" }]); setDirty(true); }}><Plus className="h-4 w-4" />Agregar restricción</Button>}
      </div>
      {editable && <EditorFooter dirty={dirty} loading={save.isPending} onReset={() => { setRows(init()); setDirty(false); }}
        onSave={() => save.mutate({ constraints: rows.map((r) => ({ optionAId: Number(r.optionAId), optionBId: r.optionBId ? Number(r.optionBId) : null, sizeId: r.sizeId ? Number(r.sizeId) : null, reason: r.reason })) })} />}
    </div>
  );
}

// ======================================================================= proveedores
export function SuppliersEditor({ product, editable }: { product: ProductDetail; editable: boolean }) {
  const suppliers = useAllSuppliers();
  const init = () => product.suppliers.map((s) => ({ supplierId: String(s.supplierId), cost: sv(s.cost), leadTimeDays: sv(s.leadTimeDays), notes: s.notes ?? "" }));
  const [rows, setRows] = React.useState(init);
  const [dirty, setDirty] = React.useState(false);
  React.useEffect(() => { setRows(init()); setDirty(false); }, [product]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = useSaver(product, "/suppliers", "Proveedores guardados");
  const upd = (i: number, k: string, v: string) => { setRows((r) => r.map((x, j) => (j === i ? { ...x, [k]: v } : x))); setDirty(true); };
  return (
    <div>
      <div className="space-y-3 p-5">
        {rows.map((r, i) => (
          <div key={i} className="grid grid-cols-2 gap-3 md:grid-cols-12">
            <Field label="Proveedor" className="col-span-2 md:col-span-4"><Select value={r.supplierId} disabled={!editable} onChange={(e) => upd(i, "supplierId", e.target.value)}><option value="">Selecciona…</option>{suppliers.data?.map((s) => <option key={s.id} value={s.id}>{s.tradeName}</option>)}</Select></Field>
            {product.costsVisible && <Field label="Costo acordado" className="md:col-span-2"><CurrencyInput value={r.cost} disabled={!editable} onChange={(e) => upd(i, "cost", e.target.value)} /></Field>}
            <Field label="Días de entrega" className="md:col-span-2"><Input type="number" min={0} value={r.leadTimeDays} disabled={!editable} onChange={(e) => upd(i, "leadTimeDays", e.target.value)} /></Field>
            <Field label="Notas" className="md:col-span-3"><Input value={r.notes} disabled={!editable} onChange={(e) => upd(i, "notes", e.target.value)} /></Field>
            {editable && <div className="flex items-end md:col-span-1"><Button variant="ghost" size="icon" className="text-danger" aria-label="Quitar" onClick={() => { setRows((x) => x.filter((_, j) => j !== i)); setDirty(true); }}><Trash2 className="h-4 w-4" /></Button></div>}
          </div>
        ))}
        {rows.length === 0 && <p className="text-sm text-stone">Sin proveedores asociados.</p>}
        {editable && <Button variant="outline" size="sm" onClick={() => { setRows((r) => [...r, { supplierId: "", cost: "", leadTimeDays: "", notes: "" }]); setDirty(true); }}><Plus className="h-4 w-4" />Agregar proveedor</Button>}
      </div>
      {editable && <EditorFooter dirty={dirty} loading={save.isPending} onReset={() => { setRows(init()); setDirty(false); }}
        onSave={() => save.mutate({ suppliers: rows.filter((r) => r.supplierId).map((r) => ({ supplierId: Number(r.supplierId), cost: toNumberOrNull(r.cost), leadTimeDays: toNumberOrNull(r.leadTimeDays), notes: r.notes || null })) })} />}
    </div>
  );
}

// ======================================================================= fotografías
export function ImagesEditor({ product, editable }: { product: ProductDetail; editable: boolean }) {
  const qc = useQueryClient();
  const [removing, setRemoving] = React.useState<number | null>(null);
  const done = (p: ProductDetail) => { qc.setQueryData(["product", p.id], p); qc.invalidateQueries({ queryKey: ["products"] }); };
  const add = useMutation({ mutationFn: (fileId: number) => api<ProductDetail>(`/products/${product.id}/images`, { method: "POST", body: { fileId, main: false } }), onSuccess: (p) => { done(p); toast.success("Fotografía agregada"); } });
  const main = useMutation({ mutationFn: (id: number) => api<ProductDetail>(`/products/${product.id}/images/${id}`, { method: "PATCH", body: { main: true } }), onSuccess: done });
  const del = useMutation({ mutationFn: (id: number) => api<ProductDetail>(`/products/${product.id}/images/${id}`, { method: "DELETE" }), onSuccess: (p) => { done(p); setRemoving(null); toast.success("Fotografía eliminada"); } });
  return (
    <div className="space-y-4 p-5">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
        {product.images.map((img) => (
          <figure key={img.id} className="overflow-hidden rounded-xl border border-line bg-white">
            <Thumb url={img.file.url} alt={img.caption ?? product.name} className="aspect-[4/3] w-full" rounded="rounded-none" />
            <figcaption className="flex items-center justify-between gap-2 p-2">
              {img.main ? <StatusBadge label="Principal" tone="accent" /> : editable ? <Button variant="ghost" size="sm" onClick={() => main.mutate(img.id)}>Hacer principal</Button> : <span />}
              {editable && <Button variant="ghost" size="icon" className="text-danger" aria-label="Eliminar fotografía" onClick={() => setRemoving(img.id)}><Trash2 className="h-4 w-4" /></Button>}
            </figcaption>
          </figure>
        ))}
      </div>
      {product.images.length === 0 && <p className="text-sm text-stone">Aún no hay fotografías reales registradas.</p>}
      {editable && <FileUploader purpose="PRODUCT_IMAGE" multiple label="Agregar fotografías" onUploaded={(f) => add.mutate(f.id)} />}
      <ConfirmDialog open={removing !== null} onOpenChange={(v) => !v && setRemoving(null)} title="Eliminar fotografía" danger confirmLabel="Eliminar"
        description="Las cotizaciones ya emitidas conservan su imagen original." loading={del.isPending} onConfirm={() => removing && del.mutate(removing)} />
    </div>
  );
}

// ======================================================================= variantes y precios especiales
export function VariantsList({ product }: { product: ProductDetail }) {
  const [page, setPage] = React.useState(0);
  const q = useQuery({ queryKey: ["variants", product.id, page], queryFn: () => api<Page<Variant>>(`/products/${product.id}/variants`, { query: { page } }) });
  return (
    <div className="p-5">
      <p className="mb-3 text-sm text-stone">Configuraciones que ya se han cotizado. Se registran automáticamente; no es necesario crear cada combinación.</p>
      {!q.data?.content.length ? <p className="text-sm text-stone">Aún no hay configuraciones usadas.</p> : (
        <ul className="divide-y divide-line rounded-xl border border-line bg-white">
          {q.data.content.map((v) => (
            <li key={v.id} className="px-4 py-2.5 text-sm"><span className="num font-medium">{v.configCode}</span><span className="ml-3 text-stone">{[v.sizeName, ...v.options].filter(Boolean).join(" · ")}</span></li>
          ))}
        </ul>
      )}
      {q.data && q.data.totalPages > 1 && <div className="mt-3 flex gap-2"><Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>Anterior</Button><Button size="sm" variant="outline" disabled={page >= q.data.totalPages - 1} onClick={() => setPage(page + 1)}>Siguiente</Button></div>}
    </div>
  );
}

export function OverridesPanel({ product, current }: { product: ProductDetail; current?: { sizeId: number | null; selections: { attributeId: number; optionId: number }[]; configCode: string } }) {
  const { can } = useSession();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["overrides", product.id], queryFn: () => api<PricingOverride[]>(`/products/${product.id}/pricing-overrides`), enabled: can("PRICING_VIEW") });
  const [open, setOpen] = React.useState(false);
  const [amount, setAmount] = React.useState("");
  const [reason, setReason] = React.useState("");
  const [type, setType] = React.useState("SALE_PRICE");
  const create = useMutation({
    mutationFn: () => api(`/products/${product.id}/pricing-overrides`, { method: "POST", body: { configuration: { productId: product.id, sizeId: current?.sizeId, selections: current?.selections, quantity: 1 }, priceType: type, amount: Number(amount), reason } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["overrides", product.id] }); qc.invalidateQueries({ queryKey: ["pricing"] }); setOpen(false); toast.success("Precio especial guardado"); },
  });
  const disable = useMutation({
    mutationFn: (id: number) => api(`/products/${product.id}/pricing-overrides/${id}`, { method: "DELETE" }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["overrides", product.id] }); qc.invalidateQueries({ queryKey: ["pricing"] }); },
  });
  if (!can("PRICING_VIEW")) return null;
  return (
    <div className="p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-sm text-stone">Excepciones autorizadas para una configuración exacta (sustituyen el cálculo).</p>
        {can("PRICING_MANAGE") && current && <Button size="sm" variant="outline" onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Precio especial para {current.configCode}</Button>}
      </div>
      {!q.data?.length ? <p className="text-sm text-stone">Sin precios especiales.</p> : (
        <ul className="divide-y divide-line rounded-xl border border-line bg-white">
          {q.data.map((o) => (
            <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm">
              <span><span className="num font-medium">{o.configCode}</span> · {o.priceType === "SALE_PRICE" ? "Precio de venta" : "Costo"} <b className="num">{money(o.amount)}</b> <span className="text-stone">— {o.reason}</span></span>
              {o.active ? (can("PRICING_MANAGE") ? <Button size="sm" variant="ghost" onClick={() => disable.mutate(o.id)}>Desactivar</Button> : <StatusBadge label="Activo" tone="success" />) : <StatusBadge label="Inactivo" />}
            </li>
          ))}
        </ul>
      )}
      <Modal open={open} onOpenChange={setOpen} title="Precio especial" description={current?.configCode}
        footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button><Button loading={create.isPending} disabled={!amount || reason.trim().length < 3} onClick={() => create.mutate()}>Guardar</Button></>}>
        <div className="grid gap-4">
          <Field label="Tipo"><Select value={type} onChange={(e) => setType(e.target.value)}><option value="SALE_PRICE">Precio de venta unitario</option>{product.costsVisible && <option value="COST">Costo de fabricación</option>}</Select></Field>
          <Field label="Importe"><CurrencyInput value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
          <Field label="Motivo" required><Input value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        </div>
      </Modal>
    </div>
  );
}
