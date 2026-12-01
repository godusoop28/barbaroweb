"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import type { Attribute, AttributeOption } from "@/types/api";
import { PageHeader } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select } from "@/components/ui/field";
import { Alert, Card, EmptyState, ErrorState, LoadingSkeleton, StatusBadge } from "@/components/ui/feedback";
import { Modal } from "@/components/ui/overlay";
import { FileUploader, Thumb } from "@/components/catalog/media";
import { useAllMaterials, useAttributes, useMaterialTypes } from "@/hooks/use-catalog";

function AttributeForm({ attr, onDone }: { attr?: Attribute; onDone: () => void }) {
  const qc = useQueryClient();
  const types = useMaterialTypes();
  const [v, setV] = React.useState({ name: attr?.name ?? "", code: attr?.code ?? "", description: attr?.description ?? "", materialTypeId: attr?.materialTypeId ? String(attr.materialTypeId) : "", affectsPrice: attr?.affectsPrice ?? true, active: attr?.active ?? true });
  const [error, setError] = React.useState<string | null>(null);
  const save = useMutation({
    mutationFn: () => {
      const body = { ...v, description: v.description || null, materialTypeId: v.materialTypeId ? Number(v.materialTypeId) : null, sortOrder: attr?.sortOrder, version: attr?.version };
      return attr ? api(`/attributes/${attr.id}`, { method: "PATCH", body }) : api("/attributes", { method: "POST", body });
    },
    meta: { silent: true },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["attributes"] }); toast.success("Característica guardada"); onDone(); },
    onError: (e: ApiError) => setError(e.message),
  });
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      {error && <Alert tone="danger">{error}</Alert>}
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Nombre" required className="sm:col-span-2"><Input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} placeholder="Ej. Madera" /></Field>
        <Field label="Código" required><Input value={v.code} className="uppercase" maxLength={10} onChange={(e) => setV({ ...v, code: e.target.value.toUpperCase() })} /></Field>
      </div>
      <Field label="Tipo de material relacionado" hint="Opcional: limita las opciones a materiales de ese tipo."><Select value={v.materialTypeId} onChange={(e) => setV({ ...v, materialTypeId: e.target.value })}><option value="">Ninguno</option>{types.data?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></Field>
      <Field label="Descripción"><Input value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} /></Field>
      <Checkbox label="Afecta el precio" description="Si está marcado, cada opción debe tener una regla de precio (aunque sea «sin incremento»)." checked={v.affectsPrice} onChange={(e) => setV({ ...v, affectsPrice: e.target.checked })} />
      <Checkbox label="Activa" checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} />
      <div className="flex justify-end gap-2"><Button variant="outline" onClick={onDone}>Cancelar</Button><Button type="submit" loading={save.isPending}>Guardar</Button></div>
    </form>
  );
}

function OptionForm({ attr, option, onDone }: { attr: Attribute; option?: AttributeOption; onDone: () => void }) {
  const qc = useQueryClient();
  const materials = useAllMaterials();
  const types = useMaterialTypes();
  const grades = types.data?.find((t) => t.id === attr.materialTypeId)?.grades ?? types.data?.flatMap((t) => t.grades) ?? [];
  const mats = (materials.data ?? []).filter((m) => !attr.materialTypeId || m.materialTypeId === attr.materialTypeId);
  const [link, setLink] = React.useState<"none" | "material" | "grade">(option?.materialId ? "material" : option?.materialGradeId ? "grade" : "none");
  const [v, setV] = React.useState({ name: option?.name ?? "", code: option?.code ?? "", materialId: option?.materialId ? String(option.materialId) : "", materialGradeId: option?.materialGradeId ? String(option.materialGradeId) : "",
    colorHex: option?.colorHex ?? "", active: option?.active ?? true, imageFileId: option?.image?.id ?? null as number | null, imageUrl: option?.image?.url });
  const [error, setError] = React.useState<string | null>(null);
  const save = useMutation({
    mutationFn: () => {
      const body = { name: v.name, code: v.code, materialId: link === "material" && v.materialId ? Number(v.materialId) : null, materialGradeId: link === "grade" && v.materialGradeId ? Number(v.materialGradeId) : null,
        colorHex: v.colorHex || null, imageFileId: v.imageFileId, active: v.active, sortOrder: option?.sortOrder, version: option?.version };
      return option ? api(`/attribute-options/${option.id}`, { method: "PATCH", body }) : api(`/attributes/${attr.id}/options`, { method: "POST", body });
    },
    meta: { silent: true },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["attributes"] }); qc.invalidateQueries({ queryKey: ["configurator"] }); toast.success("Opción guardada"); onDone(); },
    onError: (e: ApiError) => setError(e.message),
  });
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      {error && <Alert tone="danger">{error}</Alert>}
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Nombre" required className="sm:col-span-2"><Input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} placeholder="Ej. Nogal" /></Field>
        <Field label="Código" required hint="Se usa en el código del mueble"><Input value={v.code} className="num uppercase" maxLength={10} onChange={(e) => setV({ ...v, code: e.target.value.toUpperCase() })} placeholder="NOG" /></Field>
      </div>
      <Field label="Vinculación">
        <div className="flex flex-wrap gap-4 text-sm">
          {[["none", "Ninguna"], ["material", "A un material concreto"], ["grade", "A un rango comercial"]].map(([k, l]) => (
            <label key={k} className="flex items-center gap-2"><input type="radio" className="accent-[#402622]" checked={link === k} onChange={() => setLink(k as typeof link)} />{l}</label>
          ))}
        </div>
      </Field>
      {link === "material" && <Field label="Material"><Select value={v.materialId} onChange={(e) => setV({ ...v, materialId: e.target.value })}><option value="">Selecciona…</option>{mats.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.code})</option>)}</Select></Field>}
      {link === "grade" && <Field label="Rango comercial"><Select value={v.materialGradeId} onChange={(e) => setV({ ...v, materialGradeId: e.target.value })}><option value="">Selecciona…</option>{grades.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</Select></Field>}
      <Field label="Color de muestra"><div className="flex gap-2"><input type="color" value={v.colorHex || "#d9cdbe"} onChange={(e) => setV({ ...v, colorHex: e.target.value.toUpperCase() })} className="h-10 w-12 rounded border border-line" aria-label="Color" /><Input value={v.colorHex} onChange={(e) => setV({ ...v, colorHex: e.target.value })} placeholder="Opcional" /></div></Field>
      <Field label="Imagen de muestra">{v.imageUrl ? <div className="flex items-center gap-3"><Thumb url={v.imageUrl} alt={v.name} className="h-14 w-14" /><Button variant="ghost" size="sm" onClick={() => setV({ ...v, imageFileId: null, imageUrl: undefined })}>Quitar</Button></div> : <FileUploader purpose="OPTION_IMAGE" label="Subir imagen" onUploaded={(f) => setV({ ...v, imageFileId: f.id, imageUrl: f.url })} />}</Field>
      <Checkbox label="Activa" description="Las opciones inactivas no aparecen para cotizar." checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} />
      <div className="flex justify-end gap-2"><Button variant="outline" onClick={onDone}>Cancelar</Button><Button type="submit" loading={save.isPending}>Guardar</Button></div>
    </form>
  );
}

export default function AttributesPage() {
  const q = useAttributes();
  const [attrForm, setAttrForm] = React.useState<{ open: boolean; a?: Attribute }>({ open: false });
  const [optForm, setOptForm] = React.useState<{ a: Attribute; o?: AttributeOption } | null>(null);
  return (
    <>
      <PageHeader title="Características y variantes" description="Define características (madera, tapicería, acabado…) y sus opciones. Cada producto elige cuáles aplican; las combinaciones se generan bajo demanda."
        actions={<Button onClick={() => setAttrForm({ open: true })}><Plus className="h-4 w-4" />Nueva característica</Button>} />
      {q.error ? <ErrorState message={(q.error as Error).message} onRetry={() => q.refetch()} /> : !q.data ? <LoadingSkeleton /> : !q.data.length ? <EmptyState title="Sin características" /> : (
        <div className="grid gap-5 lg:grid-cols-2">
          {q.data.map((a) => (
            <Card key={a.id} title={`${a.name} · ${a.code}`} description={[a.materialTypeName && `Tipo: ${a.materialTypeName}`, a.affectsPrice ? "Afecta el precio" : "No afecta el precio"].filter(Boolean).join(" · ")}
              actions={<>{!a.active && <StatusBadge label="Inactiva" />}<Button size="sm" variant="ghost" onClick={() => setAttrForm({ open: true, a })}><Pencil className="h-4 w-4" />Editar</Button><Button size="sm" variant="outline" onClick={() => setOptForm({ a })}><Plus className="h-4 w-4" />Opción</Button></>}>
              <ul className="divide-y divide-line">
                {a.options.map((o) => (
                  <li key={o.id} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                    {o.image ? <Thumb url={o.image.url} alt={o.name} className="h-8 w-8" /> : <span className="h-8 w-8 rounded-lg border border-line" style={{ background: o.colorHex ?? "#F5F2ED" }} />}
                    <span className="flex-1"><span className="font-medium">{o.name}</span> <span className="num text-xs text-stone">{o.code}</span>
                      {(o.materialName || o.materialGradeName) && <span className="block text-xs text-stone">{o.materialName ? `Material: ${o.materialName}` : `Rango: ${o.materialGradeName}`}</span>}</span>
                    {!o.active && <StatusBadge label="Inactiva" />}
                    <Button size="sm" variant="ghost" onClick={() => setOptForm({ a, o })} aria-label={`Editar ${o.name}`}><Pencil className="h-4 w-4" /></Button>
                  </li>
                ))}
                {!a.options.length && <li className="px-5 py-4 text-sm text-stone">Sin opciones.</li>}
              </ul>
            </Card>
          ))}
        </div>
      )}
      <Modal open={attrForm.open} onOpenChange={(o) => !o && setAttrForm({ open: false })} title={attrForm.a ? "Editar característica" : "Nueva característica"}>
        {attrForm.open && <AttributeForm attr={attrForm.a} onDone={() => setAttrForm({ open: false })} />}
      </Modal>
      <Modal open={!!optForm} onOpenChange={(o) => !o && setOptForm(null)} title={optForm?.o ? `Editar opción de ${optForm.a.name}` : `Nueva opción de ${optForm?.a.name ?? ""}`}>
        {optForm && <OptionForm attr={optForm.a} option={optForm.o} onDone={() => setOptForm(null)} />}
      </Modal>
    </>
  );
}
