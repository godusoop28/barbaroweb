"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import type { ProductDetail } from "@/types/api";
import { toNumberOrNull } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { CurrencyInput, Field, Input, Select } from "@/components/ui/field";
import { StatusBadge } from "@/components/ui/feedback";
import { ConfirmDialog } from "@/components/ui/overlay";
import { useAllSuppliers } from "@/hooks/use-catalog";
import { FileUploader, Thumb } from "./media";

const sv = (v?: number | null) => (v == null ? "" : String(v));

function useSaver(product: ProductDetail, path: string, success: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: unknown) => api<ProductDetail>(`/products/${product.id}${path}`, { method: "PUT", body }),
    onSuccess: (p) => { qc.setQueryData(["product", p.id], p); toast.success(success); },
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
            <Thumb url={img.file.thumbUrl ?? img.file.url} alt={img.caption ?? product.baseCode} className="aspect-[4/3] w-full" rounded="rounded-none" />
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

