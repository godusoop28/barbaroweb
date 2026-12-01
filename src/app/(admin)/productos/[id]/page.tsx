"use client";

import * as React from "react";
import { use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, FilePlus2, MoreHorizontal, Pencil, Power } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { dateTime, money, percent } from "@/lib/format";
import { chargeMode, markupStrategy } from "@/lib/labels";
import type { ProductDetail } from "@/types/api";
import { PageHeader } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Alert, Card, ErrorState, KeyValue, LoadingSkeleton, StatusBadge } from "@/components/ui/feedback";
import { ConfirmDialog, Menu } from "@/components/ui/overlay";
import { Tabs } from "@/components/ui/tabs";
import { ImageGallery } from "@/components/catalog/media";
import { VariantConfigurator, type ConfiguredItem } from "@/components/catalog/variant-configurator";
import { AttributesEditor, ComponentsEditor, ConstraintsEditor, ConsumptionsEditor, ImagesEditor, OverridesPanel, SizesEditor, SuppliersEditor, VariantsList } from "@/components/catalog/product-editors";
import { useSession } from "@/providers/session";
import { PENDING_ITEM_KEY } from "@/lib/constants";


export default function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const qc = useQueryClient();
  const { can } = useSession();
  const q = useQuery({ queryKey: ["product", Number(id)], queryFn: () => api<ProductDetail>(`/products/${id}`) });
  const [confirm, setConfirm] = React.useState(false);
  const [tab, setTab] = React.useState("resumen");
  const [current, setCurrent] = React.useState<{ sizeId: number | null; selections: { attributeId: number; optionId: number }[]; configCode: string }>();
  const status = useMutation({
    mutationFn: (active: boolean) => api<ProductDetail>(`/products/${id}/status`, { method: "PATCH", body: { active } }),
    onSuccess: (p) => { qc.setQueryData(["product", p.id], p); qc.invalidateQueries({ queryKey: ["products"] }); setConfirm(false); toast.success(p.active ? "Producto reactivado" : "Producto desactivado"); },
  });
  const duplicate = useMutation({
    mutationFn: () => api<ProductDetail>(`/products/${id}/duplicate`, { method: "POST", body: {} }),
    onSuccess: (p) => { qc.invalidateQueries({ queryKey: ["products"] }); toast.success("Producto duplicado", { description: `${p.baseCode} (inactivo para revisión)` }); router.push(`/productos/${p.id}`); },
  });

  if (q.error) return <ErrorState message={(q.error as Error).message} onRetry={() => q.refetch()} />;
  if (!q.data) return <LoadingSkeleton rows={10} />;
  const p = q.data;
  const editable = can("PRODUCTS_UPDATE");

  const addToQuotation = (item: ConfiguredItem) => {
    sessionStorage.setItem(PENDING_ITEM_KEY, JSON.stringify({ productId: item.productId, sizeId: item.sizeId, selections: item.selections, quantity: item.quantity }));
    router.push("/cotizaciones/nueva");
  };

  return (
    <>
      <PageHeader eyebrow={`${p.baseCode} · ${p.categoryName}`} title={p.name}
        actions={<>
          {can("QUOTATIONS_CREATE") && p.active && <Button onClick={() => setTab("simular")}><FilePlus2 className="h-4 w-4" />Agregar a cotización</Button>}
          {editable && <Link href={`/productos/${p.id}/editar`}><Button variant="outline"><Pencil className="h-4 w-4" />Editar</Button></Link>}
          <Menu trigger={<Button variant="outline" size="icon" aria-label="Más acciones"><MoreHorizontal className="h-4 w-4" /></Button>} items={[
            { label: "Duplicar producto", icon: <Copy className="h-4 w-4" />, onSelect: () => duplicate.mutate(), disabled: !can("PRODUCTS_CREATE") },
            { label: p.active ? "Desactivar" : "Reactivar", icon: <Power className="h-4 w-4" />, onSelect: () => (p.active ? setConfirm(true) : status.mutate(true)), disabled: !can("PRODUCTS_ARCHIVE"), danger: p.active },
          ]} />
        </>} />

      {!p.active && <Alert tone="warning" className="mb-4">Producto inactivo: no aparece para cotizar.</Alert>}
      {p.setupWarnings.length > 0 && (
        <Alert tone="warning" title="Configuración pendiente para poder cotizar" className="mb-5">
          <ul className="list-disc pl-5">{p.setupWarnings.map((w) => <li key={w}>{w}</li>)}</ul>
        </Alert>
      )}

      <Tabs value={tab} onValueChange={setTab} tabs={[
        {
          value: "resumen", label: "Resumen", content: (
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
              <Card className="p-5"><ImageGallery images={p.images.map((i) => ({ url: i.file.url, caption: i.caption }))} alt={p.name} /></Card>
              <div className="space-y-5">
                <Card title="Información general">
                  <dl className="grid grid-cols-2 gap-4 p-5">
                    <KeyValue label="Estado" value={<StatusBadge label={p.active ? "Activo" : "Inactivo"} tone={p.active ? "success" : "neutral"} />} />
                    <KeyValue label="Fabricación estimada" value={p.manufacturingDays ? `${p.manufacturingDays} días` : "—"} />
                    <KeyValue label="Medidas" value={p.dimensionsText} />
                    <KeyValue label="Tamaños" value={p.sizes.filter((s) => s.active).map((s) => s.name).join(", ") || "Tamaño único"} />
                    <KeyValue className="col-span-2" label="Descripción para cotizaciones" value={p.commercialDescription ?? p.description} />
                    {p.internalNotes && <KeyValue className="col-span-2" label="Observaciones internas" value={p.internalNotes} />}
                    <KeyValue label="Última modificación" value={`${dateTime(p.updatedAt)}${p.updatedByName ? ` · ${p.updatedByName}` : ""}`} />
                    <KeyValue label="Registrado por" value={p.createdByName} />
                  </dl>
                </Card>
                <Card title="Precio">
                  <dl className="grid grid-cols-2 gap-4 p-5">
                    <KeyValue label="Cómo se calcula" value={p.pricingMode === "FIXED_PRICE" ? "Precio comercial fijo" : "A partir del costo"} />
                    {p.pricingMode === "FIXED_PRICE" && <KeyValue label="Precio fijo" value={money(p.fixedPrice)} />}
                    {p.costsVisible && <>
                      <KeyValue label="Costo base" value={money(p.baseCost)} />
                      <KeyValue label="Estrategia" value={p.markupStrategy ? `${markupStrategy[p.markupStrategy]} ${percent(p.markupPercent)}` : "Configuración general"} />
                      <KeyValue label="Embalaje" value={`${money(p.packagingCost)} · ${chargeMode[p.packagingMode]}`} />
                      <KeyValue label="Flete" value={`${money(p.freightCost)} · ${chargeMode[p.freightMode]}`} />
                    </>}
                  </dl>
                </Card>
              </div>
            </div>
          ),
        },
        {
          value: "simular", label: "Simular precio", content: (
            <div id="simular">
              <VariantConfigurator productId={p.id} onAdd={can("QUOTATIONS_CREATE") ? addToQuotation : undefined} onResult={setCurrent} />
              <Card title="Precios especiales" className="mt-6"><OverridesPanel product={p} current={current} /></Card>
            </div>
          ),
        },
        { value: "tamanos", label: "Tamaños", content: <Card><SizesEditor product={p} editable={editable} /></Card> },
        { value: "caracteristicas", label: "Características", content: <Card><AttributesEditor product={p} editable={editable} /></Card> },
        { value: "consumos", label: "Consumos", content: <Card><ConsumptionsEditor product={p} editable={editable} /></Card> },
        { value: "costos", label: "Desglose de costos", hidden: !p.costsVisible, content: <Card><ComponentsEditor product={p} /></Card> },
        { value: "restricciones", label: "Restricciones", content: <Card><ConstraintsEditor product={p} editable={editable} /></Card> },
        { value: "fotos", label: "Fotografías", content: <Card><ImagesEditor product={p} editable={editable} /></Card> },
        { value: "proveedores", label: "Proveedores", content: <Card><SuppliersEditor product={p} editable={editable} /></Card> },
        { value: "variantes", label: "Configuraciones usadas", content: <Card><VariantsList product={p} /></Card> },
      ]} />

      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Desactivar producto" danger confirmLabel="Desactivar" loading={status.isPending}
        description="Dejará de estar disponible para nuevas cotizaciones. Las cotizaciones y pedidos existentes no cambian." onConfirm={() => status.mutate(false)} />
    </>
  );
}
