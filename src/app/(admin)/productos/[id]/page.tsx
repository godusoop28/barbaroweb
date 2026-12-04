"use client";

import * as React from "react";
import { use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Calculator, Copy, FilePlus2, MoreHorizontal, Pencil, Power } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { dateTime, money, number, percent } from "@/lib/format";
import { adjustmentMethod, chargeMode, dimensionLabel, markupStrategy, optionKind, optionPricing, pricingMode, priceStatus, referenceSource, scalingLabel, unitName } from "@/lib/labels";
import type { CustomDimensionsRequest, PricingResponse, ProductDetail } from "@/types/api";
import { PageHeader } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Alert, Card, EmptyState, ErrorState, KeyValue, LoadingSkeleton, StatusBadge } from "@/components/ui/feedback";
import { Checkbox, Field, Input, Select } from "@/components/ui/field";
import { ConfirmDialog, Menu } from "@/components/ui/overlay";
import { Tabs } from "@/components/ui/tabs";
import { ImageGallery, Thumb, thumbOf } from "@/components/catalog/media";
import { PriceBreakdown } from "@/components/catalog/price-breakdown";
import { ImagesEditor, SuppliersEditor } from "@/components/catalog/product-editors";
import { CatalogSourcePanel } from "@/components/catalog/catalog-source";
import { useSession } from "@/providers/session";
import { PENDING_ITEM_KEY } from "@/lib/constants";
import { toNumberOrNull } from "@/lib/utils";

export default function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const qc = useQueryClient();
  const { can } = useSession();
  const q = useQuery({ queryKey: ["product", Number(id)], queryFn: () => api<ProductDetail>(`/products/${id}`) });
  const [confirm, setConfirm] = React.useState(false);
  const [tab, setTab] = React.useState("resumen");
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
  const cd = p.customDimensions;

  return (
    <>
      <PageHeader eyebrow={p.categoryName} title={p.baseCode}
        actions={<>
          {can("QUOTATIONS_CREATE") && p.active && <Button onClick={() => setTab("simular")}><Calculator className="h-4 w-4" />Calcular / cotizar</Button>}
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
              <Card className="p-5"><ImageGallery images={p.images.map((i) => ({ url: i.file.url, caption: i.caption }))} alt={p.baseCode} /></Card>
              <div className="space-y-5">
                <Card title="Información general">
                  <dl className="grid grid-cols-2 gap-4 p-5">
                    <KeyValue label="Estado" value={<StatusBadge label={p.active ? "Activo" : "Inactivo"} tone={p.active ? "success" : "neutral"} />} />
                    <KeyValue label="Categoría" value={p.categoryName} />
                    <KeyValue label="Tiempo de fabricación" value={p.manufacturingTimeText ?? "—"} />
                    <KeyValue label="Medidas" value={p.dimensionsText ?? "—"} />
                    {p.specialDimensions && <KeyValue className="col-span-2" label="Nota de medidas" value={p.specialDimensions} />}
                    <KeyValue label="Medidas personalizadas" value={cd.enabled ? `Sí · ${dimensionLabel[cd.referenceDimension ?? "LENGTH"]} como referencia` : "No"} />
                    {cd.enabled && <KeyValue label="Método" value={`${adjustmentMethod[cd.adjustmentMethod ?? "PROPORTIONAL"]?.label} · ${referenceSource[cd.referenceCostSource ?? "MATERIALS"]?.label}`} />}
                    {p.internalNotes && <KeyValue className="col-span-2" label="Observaciones internas" value={p.internalNotes} />}
                    <KeyValue label="Última modificación" value={`${dateTime(p.updatedAt)}${p.updatedByName ? ` · ${p.updatedByName}` : ""}`} />
                    <KeyValue label="Registrado por" value={p.createdByName} />
                  </dl>
                </Card>
                <Card title="Precio">
                  <dl className="grid grid-cols-2 gap-4 p-5">
                    <KeyValue label="Modalidad" value={pricingMode[p.pricingMode]?.label ?? "Calculado"} />
                    {p.pricingMode !== "COST_PLUS" && <KeyValue label={p.pricingMode === "FIXED_PRICE" ? "Precio fijo" : "Precio base"} value={p.basePrice != null ? money(p.basePrice) : <span className="text-sm text-warning">Pendiente</span>} />}
                    <KeyValue label="Precio de la configuración predeterminada (sin IVA)" value={p.pricing.valid && p.pricing.unitPrice != null ? <span className="num text-lg font-semibold text-coffee">{money(p.pricing.unitPrice)}</span> : <span className="text-sm text-warning">PENDIENTE DE CONFIGURACIÓN DE COSTOS</span>} />
                    {p.costsVisible && <>
                      <KeyValue label="Mano de obra fija" value={p.pricing.laborCost != null ? money(p.pricing.laborCost) : "—"} />
                      <KeyValue label="Opciones predeterminadas" value={p.pricing.optionsCost != null ? money(p.pricing.optionsCost) : "—"} />
                      <KeyValue label="Materiales fijos" value={p.pricing.valid ? money(p.pricing.materialsCost) : <span className="text-sm text-warning">Pendiente</span>} />
                      <KeyValue label="Costo total" value={p.pricing.valid ? money(p.pricing.totalCost) : <span className="text-sm text-warning">Pendiente</span>} />
                      <KeyValue label="Estrategia" value={p.markupStrategy ? `${markupStrategy[p.markupStrategy]} ${percent(p.markupPercent)}` : "Configuración general"} />
                      <KeyValue label="Emplaye" value={`${money(p.packagingCost)} · ${chargeMode[p.packagingMode]}${p.packagingAdjustable ? " · ajustable" : ""}`} />
                      <KeyValue label="Flete" value={`${money(p.freightCost)} · ${chargeMode[p.freightMode]}${p.freightAdjustable ? " · ajustable" : ""}`} />
                      {cd.enabled && cd.referenceCostSource === "SUPPLIER" && <KeyValue label="Costo del proveedor" value={money(cd.supplierReferenceCost)} />}
                    </>}
                  </dl>
                  {!p.pricing.valid && p.pricing.errors.length > 0 && (
                    <div className="px-5 pb-5"><Alert tone="warning"><ul className="list-disc pl-5">{p.pricing.errors.map((e, i) => <li key={i}>{e.message}</li>)}</ul></Alert></div>
                  )}
                  {p.legacy && (p.legacy.baseCost != null || p.legacy.fixedPrice != null) && (
                    <p className="px-5 pb-4 text-xs text-stone">Referencia histórica (sólo lectura): {p.legacy.name ?? ""} {p.legacy.baseCost != null && `· costo base ${money(p.legacy.baseCost)}`} {p.legacy.fixedPrice != null && `· precio fijo ${money(p.legacy.fixedPrice)}`}</p>
                  )}
                </Card>
              </div>
            </div>
          ),
        },
        { value: "configuracion", label: "Mano de obra y opciones", content: <ConfigurationView product={p} /> },
        { value: "materiales", label: `Materiales fijos (${p.materials.length})`, content: <Card><MaterialsTable product={p} /></Card> },
        { value: "simular", label: "Calcular precio", content: <PriceSimulator product={p} /> },
        { value: "fotos", label: "Fotografías", content: <Card><ImagesEditor product={p} editable={editable} /></Card> },
        { value: "proveedores", label: "Proveedores", content: <Card><SuppliersEditor product={p} editable={editable} /></Card> },
        { value: "catalogo", label: "Catálogo", content: <CatalogSourcePanel productId={p.id} /> },
      ]} />

      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Desactivar producto" danger confirmLabel="Desactivar" loading={status.isPending}
        description="Dejará de estar disponible para nuevas cotizaciones. Las cotizaciones y pedidos existentes no cambian." onConfirm={() => status.mutate(false)} />
    </>
  );
}

function MaterialsTable({ product }: { product: ProductDetail }) {
  if (!product.materials.length) return <EmptyState title="Sin materiales" description="Edita el producto y marca los materiales que lleva." />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-ivory text-left text-xs text-stone">
          <tr><th className="px-4 py-2" /><th className="px-4 py-2">Material</th><th className="px-4 py-2">Tipo</th><th className="px-4 py-2 text-right">Cantidad / costeo</th><th className="px-4 py-2">Medida especial</th>
            {product.costsVisible && <><th className="px-4 py-2 text-right">Precio unitario</th><th className="px-4 py-2 text-right">Importe</th></>}<th className="px-4 py-2">Estado</th></tr>
        </thead>
        <tbody className="divide-y divide-line">
          {product.materials.map((m) => (
            <tr key={m.id}>
              <td className="px-4 py-2"><Thumb url={m.image?.url} alt={m.name} className="h-9 w-9" /></td>
              <td className="px-4 py-2">{m.name}{m.ruleSummary && <span className="block text-xs text-stone">{m.ruleSummary}</span>}</td>
              <td className="px-4 py-2 text-stone">{m.materialTypeName}</td>
              <td className="num px-4 py-2 text-right">{m.costBasis === "PER_PRODUCT"
                ? <span className="font-sans text-xs text-stone">Precio del carpintero por mueble</span>
                : <>{number(m.quantity ?? 0)} {m.unitCode}</>}</td>
              <td className="px-4 py-2 text-xs text-stone">{scalingLabel[m.scaling]}</td>
              {product.costsVisible && <><td className="num px-4 py-2 text-right">{m.costBasis === "PER_PRODUCT" ? "—" : m.unitPrice != null ? money(m.unitPrice) : "—"}</td><td className="num px-4 py-2 text-right">{m.amount != null ? money(m.amount) : "—"}</td></>}
              <td className="px-4 py-2">{!m.materialActive ? <StatusBadge label="Material inactivo" tone="danger" /> : m.costBasis === "PER_PRODUCT" && m.priceStatus === "PENDING"
                ? <StatusBadge label="Falta precio del carpintero" tone="warning" /> : <StatusBadge {...priceStatus[m.priceStatus]} />}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="px-4 py-3 text-xs text-stone">Unidades: {[...new Set(product.materials.filter((m) => m.costBasis !== "PER_PRODUCT").map((m) => m.unitCode))].map((u) => `${u} = ${unitName[u] ?? u}`).join(" · ")}</p>
    </div>
  );
}

function PriceSimulator({ product }: { product: ProductDetail }) {
  const router = useRouter();
  const { can } = useSession();
  const cd = product.customDimensions;
  const refKey = ({ LENGTH: "length", WIDTH: "width", HEIGHT: "height", DIAMETER: "diameter" } as const)[cd.referenceDimension ?? "LENGTH"];
  const [quantity, setQuantity] = React.useState("1");
  const [applyTax, setApplyTax] = React.useState(true);
  const [useCustom, setUseCustom] = React.useState(false);
  const [unit, setUnit] = React.useState(product.dimensionUnit === "cm" ? "m" : product.dimensionUnit);
  const [measure, setMeasure] = React.useState("");
  const [result, setResult] = React.useState<PricingResponse | null>(null);
  const custom: CustomDimensionsRequest | null = useCustom && toNumberOrNull(measure) !== null ? { unit, [refKey]: toNumberOrNull(measure) } : null;
  const calc = useMutation({
    mutationFn: () => api<PricingResponse>("/pricing/calculate", { method: "POST", body: { productId: product.id, quantity: Number(quantity) || 1, applyTax, customDimensions: custom } }),
    meta: { silent: true },
    onSuccess: setResult,
    onError: (e: ApiError) => toast.error("No se pudo calcular", { description: e.message }),
  });
  const addToQuotation = () => {
    sessionStorage.setItem(PENDING_ITEM_KEY, JSON.stringify({ productId: product.id, quantity: Number(quantity) || 1, customDimensions: custom }));
    router.push("/cotizaciones/nueva");
  };
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <Card title="Datos del cálculo">
        <div className="space-y-4 p-5">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Cantidad"><Input type="number" min={1} value={quantity} onChange={(e) => setQuantity(e.target.value)} /></Field>
            <Field label="IVA"><Checkbox label="Incluir IVA (16%)" checked={applyTax} onChange={(e) => setApplyTax(e.target.checked)} /></Field>
          </div>
          {cd.enabled ? (
            <div className="space-y-3 rounded-xl border border-line bg-ivory p-4">
              <Checkbox label="Medida especial" description={`Medida original: ${dimensionLabel[cd.referenceDimension ?? "LENGTH"]} ${number(cd.originalMeasure)} ${product.dimensionUnit}`}
                checked={useCustom} onChange={(e) => setUseCustom(e.target.checked)} />
              {useCustom && (
                <div className="grid grid-cols-[1fr_auto] gap-3">
                  <Field label={`${dimensionLabel[cd.referenceDimension ?? "LENGTH"]} solicitado`}><Input type="number" step="0.01" min={0} value={measure} onChange={(e) => setMeasure(e.target.value)} placeholder="2.70" /></Field>
                  <Field label="Unidad"><Select value={unit} onChange={(e) => setUnit(e.target.value)}><option value="m">m</option><option value="cm">cm</option><option value="mm">mm</option><option value="in">in</option></Select></Field>
                </div>
              )}
            </div>
          ) : <p className="text-xs text-stone">Este producto no admite medidas personalizadas.</p>}
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => calc.mutate()} loading={calc.isPending} disabled={useCustom && !custom}><Calculator className="h-4 w-4" />Calcular</Button>
            {can("QUOTATIONS_CREATE") && product.active && <Button variant="outline" onClick={addToQuotation} disabled={useCustom && !custom}><FilePlus2 className="h-4 w-4" />Agregar a nueva cotización</Button>}
          </div>
        </div>
      </Card>
      <Card title="Resultado">
        <div className="p-5">
          {!result ? <p className="text-sm text-stone">Indica los datos y presiona «Calcular».</p>
            : !result.valid ? <Alert tone="warning" title="No se puede calcular"><ul className="list-disc pl-5">{result.errors.map((e, i) => <li key={i}>{e.message}</li>)}</ul></Alert>
            : <PriceBreakdown result={result} />}
        </div>
      </Card>
    </div>
  );
}

function ConfigurationView({ product: p }: { product: ProductDetail }) {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card title="Mano de obra fija" description="Bloqueada al cotizar.">
        {p.labor.length === 0 ? <div className="p-5"><EmptyState title="Sin mano de obra" description="Edita el producto para registrar carpintería, tapicería u otros conceptos." /></div> : (
          <ul className="divide-y divide-line">
            {p.labor.map((l) => (
              <li key={l.id} className="flex items-start justify-between gap-3 px-5 py-3 text-sm">
                <span>{l.label}{l.supplierName && <span className="block text-xs text-stone">Proveedor: {l.supplierName}</span>}</span>
                {l.pending ? <StatusBadge label="Importe pendiente" tone="warning" /> : p.costsVisible ? <span className="num">{money(l.amount)}</span> : <StatusBadge label="Capturado" tone="success" />}
              </li>
            ))}
            {p.costsVisible && p.laborTotal != null && <li className="flex justify-between px-5 py-3 text-sm font-semibold text-coffee"><span>Total</span><span className="num">{money(p.laborTotal)}</span></li>}
          </ul>
        )}
      </Card>
      <Card title="Opciones personalizables" description="Lo que el vendedor puede elegir al cotizar.">
        {p.options.length === 0 ? <div className="p-5"><EmptyState title="Sin opciones" description="Este producto se cotiza tal cual." /></div> : (
          <ul className="divide-y divide-line">
            {p.options.map((o) => (
              <li key={o.id} className="space-y-1.5 px-5 py-3 text-sm">
                <p className="flex flex-wrap items-center gap-2 font-medium">{o.label} <StatusBadge label={optionKind[o.kind]?.label ?? o.kind} tone="neutral" />{o.required && <span className="text-xs font-normal text-stone">obligatoria</span>}</p>
                <p className="text-xs text-stone">{optionPricing[o.pricing]?.label}{o.pricing === "CONSUMPTION" && o.quantity != null && ` · ${number(o.quantity)} ${unitName[o.unitCode ?? ""] ?? o.unitCode ?? ""} por mueble`}</p>
                {o.typeNames.length > 0 && <p className="text-xs text-stone">Tipos permitidos: {o.typeNames.join(", ")}</p>}
                <p className="text-xs">Predeterminado: <b className="font-medium">{o.defaultMaterialName ?? "—"}</b></p>
                {o.materials.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {o.materials.map((m) => (
                      <span key={m.materialId} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-ivory py-0.5 pl-0.5 pr-2.5 text-xs">
                        <Thumb url={thumbOf(m.image)} alt={m.name} className="h-5 w-5" rounded="rounded-full" />{m.name}
                        {o.pricing === "PER_PRODUCT" && (m.pending ? <span className="text-warning">· pendiente</span> : p.costsVisible && m.productCost != null && <span className="num text-stone">· {money(m.productCost)}</span>)}
                      </span>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
