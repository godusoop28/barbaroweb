"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Pencil, Plus, Power, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import type { Category } from "@/types/api";
import { PageHeader } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Alert, Card, EmptyState, ErrorState, LoadingSkeleton, StatusBadge } from "@/components/ui/feedback";
import { ConfirmDialog, Modal } from "@/components/ui/overlay";
import { SearchInput } from "@/components/ui/data-table";
import { FileUploader, Thumb } from "@/components/catalog/media";
import { useCategories } from "@/hooks/use-catalog";

function CategoryForm({ category, onDone }: { category?: Category; onDone: () => void }) {
  const qc = useQueryClient();
  const [v, setV] = React.useState({ name: category?.name ?? "", code: category?.code ?? "", description: category?.description ?? "", imageFileId: category?.image?.id ?? null as number | null, imageUrl: category?.image?.url });
  const [error, setError] = React.useState<string | null>(null);
  const save = useMutation({
    mutationFn: () => {
      const body = { name: v.name, code: v.code, description: v.description || null, imageFileId: v.imageFileId, sortOrder: category?.sortOrder ?? null, version: category?.version };
      return category ? api(`/categories/${category.id}`, { method: "PATCH", body }) : api("/categories", { method: "POST", body });
    },
    meta: { silent: true },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["categories"] }); toast.success("Categoría guardada"); onDone(); },
    onError: (e: ApiError) => setError(e.message),
  });
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setError(null); save.mutate(); }}>
      {error && <Alert tone="danger">{error}</Alert>}
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Nombre" required className="sm:col-span-2"><Input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /></Field>
        <Field label="Prefijo" required hint="Ej. SOF"><Input value={v.code} maxLength={10} className="num uppercase" onChange={(e) => setV({ ...v, code: e.target.value.toUpperCase() })} /></Field>
      </div>
      {category && v.code !== category.code && <Alert tone="info">Cambiar el prefijo sólo afecta a los productos nuevos; los códigos existentes se conservan.</Alert>}
      <Field label="Descripción"><Textarea rows={2} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} /></Field>
      <Field label="Imagen (opcional)">
        {v.imageUrl ? <div className="flex items-center gap-3"><Thumb url={v.imageUrl} alt={v.name} className="h-16 w-20" /><Button variant="ghost" size="sm" onClick={() => setV({ ...v, imageFileId: null, imageUrl: undefined })}>Quitar</Button></div>
          : <FileUploader purpose="CATEGORY_IMAGE" label="Subir imagen" onUploaded={(f) => setV({ ...v, imageFileId: f.id, imageUrl: f.url })} />}
      </Field>
      <div className="flex justify-end gap-2"><Button variant="outline" onClick={onDone}>Cancelar</Button><Button type="submit" loading={save.isPending}>Guardar</Button></div>
    </form>
  );
}

export default function CategoriesPage() {
  const qc = useQueryClient();
  const q = useCategories();
  const [search, setSearch] = React.useState("");
  const [edit, setEdit] = React.useState<{ open: boolean; c?: Category }>({ open: false });
  const [del, setDel] = React.useState<Category | null>(null);
  const reorder = useMutation({ mutationFn: (ids: number[]) => api("/categories/reorder", { method: "POST", body: { ids } }), onSuccess: () => qc.invalidateQueries({ queryKey: ["categories"] }) });
  const status = useMutation({ mutationFn: (c: Category) => api(`/categories/${c.id}/status`, { method: "PATCH", body: { active: !c.active } }), onSuccess: () => { qc.invalidateQueries({ queryKey: ["categories"] }); toast.success("Estado actualizado"); } });
  const remove = useMutation({ mutationFn: (c: Category) => api(`/categories/${c.id}`, { method: "DELETE" }), onSuccess: () => { qc.invalidateQueries({ queryKey: ["categories"] }); setDel(null); toast.success("Categoría eliminada"); } });
  const list = (q.data ?? []).filter((c) => !search || `${c.name} ${c.code}`.toLowerCase().includes(search.toLowerCase()));
  const move = (i: number, d: number) => {
    const ids = (q.data ?? []).map((c) => c.id);
    [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
    reorder.mutate(ids);
  };
  return (
    <>
      <PageHeader title="Categorías" description="Organizan el catálogo y definen el prefijo de los códigos de producto." actions={<Button onClick={() => setEdit({ open: true })}><Plus className="h-4 w-4" />Nueva categoría</Button>} />
      <Card>
        <div className="border-b border-line px-4 py-3"><SearchInput value={search} onChange={setSearch} placeholder="Buscar categoría" className="sm:w-72" /></div>
        {q.error ? <ErrorState message={(q.error as Error).message} onRetry={() => q.refetch()} /> : !q.data ? <LoadingSkeleton /> : !list.length ? <EmptyState title="Sin categorías" /> : (
          <ul className="divide-y divide-line">
            {list.map((c) => {
              const i = q.data!.findIndex((x) => x.id === c.id);
              return (
                <li key={c.id} className="flex flex-wrap items-center gap-4 px-5 py-3">
                  <Thumb url={c.image?.url} alt={c.name} className="h-11 w-14" />
                  <div className="min-w-0 flex-1"><p className="font-medium">{c.name}</p><p className="num text-xs text-stone">{c.code} · {c.productCount} productos</p></div>
                  <StatusBadge label={c.active ? "Activa" : "Inactiva"} tone={c.active ? "success" : "neutral"} />
                  <div className="flex gap-1">
                    {!search && <><Button variant="ghost" size="icon" aria-label="Subir" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" aria-label="Bajar" disabled={i === q.data!.length - 1} onClick={() => move(i, 1)}><ArrowDown className="h-4 w-4" /></Button></>}
                    <Button variant="ghost" size="icon" aria-label="Editar" onClick={() => setEdit({ open: true, c })}><Pencil className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" aria-label={c.active ? "Desactivar" : "Reactivar"} onClick={() => status.mutate(c)}><Power className="h-4 w-4" /></Button>
                    {c.productCount === 0 && <Button variant="ghost" size="icon" className="text-danger" aria-label="Eliminar" onClick={() => setDel(c)}><Trash2 className="h-4 w-4" /></Button>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <Modal open={edit.open} onOpenChange={(o) => !o && setEdit({ open: false })} title={edit.c ? "Editar categoría" : "Nueva categoría"}>
        {edit.open && <CategoryForm category={edit.c} onDone={() => setEdit({ open: false })} />}
      </Modal>
      <ConfirmDialog open={!!del} onOpenChange={(o) => !o && setDel(null)} title="Eliminar categoría" danger confirmLabel="Eliminar" loading={remove.isPending}
        description="Sólo es posible porque no tiene productos. Esta acción no se puede deshacer." onConfirm={() => del && remove.mutate(del)} />
    </>
  );
}
