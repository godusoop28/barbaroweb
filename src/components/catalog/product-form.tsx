"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import type { ProductDetail } from "@/types/api";
import { chargeMode, markupStrategy } from "@/lib/labels";
import { toNumberOrNull } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, Alert } from "@/components/ui/feedback";
import { CurrencyInput, Field, Input, PercentageInput, Select, Textarea } from "@/components/ui/field";
import { useCategories } from "@/hooks/use-catalog";
import { useSession } from "@/providers/session";

const num = z.union([z.string(), z.number()]).optional().nullable();
const schema = z.object({
  name: z.string().trim().min(1, "Escribe el nombre comercial.").max(150),
  baseCode: z.string().trim().max(40).optional(),
  categoryId: z.string().min(1, "Selecciona la categoría."),
  description: z.string().max(2000).optional(),
  commercialDescription: z.string().max(2000).optional(),
  manufacturingDays: num, internalNotes: z.string().max(2000).optional(),
  dimensionUnit: z.string(), length: num, width: num, height: num, depth: num, diameter: num, specialDimensions: z.string().max(500).optional(),
  pricingMode: z.enum(["COST_PLUS", "FIXED_PRICE"]), baseCost: num, fixedPrice: num, markupStrategy: z.string().optional(), markupPercent: num,
  packagingCost: num, packagingMode: z.string(), freightCost: num, freightMode: z.string(), specialCost: num, specialCostNotes: z.string().max(500).optional(),
}).superRefine((v, ctx) => {
  if (!!v.markupStrategy !== (toNumberOrNull(v.markupPercent) !== null)) ctx.addIssue({ code: "custom", path: ["markupPercent"], message: "Indica estrategia y porcentaje juntos, o deja ambos vacíos." });
  if (v.markupStrategy === "MARGIN_ON_SALE" && (toNumberOrNull(v.markupPercent) ?? 0) >= 100) ctx.addIssue({ code: "custom", path: ["markupPercent"], message: "El margen debe ser menor a 100%." });
});
type FormValues = z.infer<typeof schema>;

const s = (v?: number | null) => (v === undefined || v === null ? "" : String(v));

export function ProductForm({ product }: { product?: ProductDetail }) {
  const router = useRouter();
  const qc = useQueryClient();
  const { can } = useSession();
  const canPrice = can("PRICING_MANAGE");
  const categories = useCategories(true);
  const { register, handleSubmit, watch, setError, setValue, formState: { errors, isDirty } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: product?.name ?? "", baseCode: product?.baseCode ?? "", categoryId: product ? String(product.categoryId) : "",
      description: product?.description ?? "", commercialDescription: product?.commercialDescription ?? "", manufacturingDays: s(product?.manufacturingDays),
      internalNotes: product?.internalNotes ?? "", dimensionUnit: product?.dimensionUnit ?? "cm", length: s(product?.length), width: s(product?.width),
      height: s(product?.height), depth: s(product?.depth), diameter: s(product?.diameter), specialDimensions: product?.specialDimensions ?? "",
      pricingMode: product?.pricingMode ?? "COST_PLUS", baseCost: s(product?.baseCost), fixedPrice: s(product?.fixedPrice),
      markupStrategy: product?.markupStrategy ?? "", markupPercent: s(product?.markupPercent), packagingCost: s(product?.packagingCost),
      packagingMode: product?.packagingMode ?? "IN_COST", freightCost: s(product?.freightCost), freightMode: product?.freightMode ?? "IN_COST",
      specialCost: s(product?.specialCost), specialCostNotes: product?.specialCostNotes ?? "",
    },
  });
  const mode = watch("pricingMode");
  const categoryId = watch("categoryId");

  React.useEffect(() => {
    if (product || !categoryId) return;
    api<{ code: string }>("/products/next-code", { query: { categoryId } }).then((r) => setValue("baseCode", r.code)).catch(() => undefined);
  }, [categoryId, product, setValue]);

  const save = useMutation({
    mutationFn: (v: FormValues) => {
      const body = {
        name: v.name, baseCode: v.baseCode || null, categoryId: Number(v.categoryId), description: v.description || null,
        commercialDescription: v.commercialDescription || null, manufacturingDays: toNumberOrNull(v.manufacturingDays), internalNotes: v.internalNotes || null,
        dimensionUnit: v.dimensionUnit, length: toNumberOrNull(v.length), width: toNumberOrNull(v.width), height: toNumberOrNull(v.height),
        depth: toNumberOrNull(v.depth), diameter: toNumberOrNull(v.diameter), specialDimensions: v.specialDimensions || null,
        ...(canPrice ? {
          pricingMode: v.pricingMode, baseCost: toNumberOrNull(v.baseCost), fixedPrice: toNumberOrNull(v.fixedPrice), markupStrategy: v.markupStrategy || null,
          markupPercent: toNumberOrNull(v.markupPercent), packagingCost: toNumberOrNull(v.packagingCost), packagingMode: v.packagingMode,
          freightCost: toNumberOrNull(v.freightCost), freightMode: v.freightMode, specialCost: toNumberOrNull(v.specialCost), specialCostNotes: v.specialCostNotes || null,
        } : { pricingMode: product?.pricingMode ?? v.pricingMode }),
        version: product?.version,
      };
      return product ? api<ProductDetail>(`/products/${product.id}`, { method: "PATCH", body }) : api<ProductDetail>("/products", { method: "POST", body });
    },
    meta: { silent: true },
    onSuccess: (p) => {
      qc.invalidateQueries({ queryKey: ["products"] });
      qc.setQueryData(["product", p.id], p);
      toast.success(product ? "Producto actualizado" : "Producto creado", { description: `${p.baseCode} — ${p.name}` });
      router.push(`/productos/${p.id}`);
    },
    onError: (e: ApiError) => {
      e.fieldErrors.forEach((f) => setError(f.field as keyof FormValues, { message: f.message }));
      toast.error("No se pudo guardar", { description: e.message });
    },
  });

  return (
    <form onSubmit={handleSubmit((v) => save.mutate(v))} className="space-y-5" noValidate>
      <Card title="Información general">
        <div className="grid gap-4 p-5 md:grid-cols-2">
          <Field label="Nombre comercial" required error={errors.name?.message}><Input {...register("name")} invalid={!!errors.name} /></Field>
          <Field label="Categoría" required error={errors.categoryId?.message}>
            <Select {...register("categoryId")} invalid={!!errors.categoryId}>
              <option value="">Selecciona…</option>
              {categories.data?.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.code})</option>)}
            </Select>
          </Field>
          <Field label="Código base" error={errors.baseCode?.message} hint={product ? "Cambiarlo no altera cotizaciones ya emitidas." : "Se sugiere automáticamente; puedes conservar un código original de BÁRBARO."}>
            <Input {...register("baseCode")} className="num uppercase" />
          </Field>
          <Field label="Tiempo estimado de fabricación (días)" error={errors.manufacturingDays?.message}><Input type="number" min={0} {...register("manufacturingDays")} /></Field>
          <Field label="Descripción" className="md:col-span-2"><Textarea rows={3} {...register("description")} /></Field>
          <Field label="Descripción para cotizaciones" className="md:col-span-2" hint="Es el texto que verá el cliente en el PDF."><Textarea rows={3} {...register("commercialDescription")} /></Field>
          <Field label="Observaciones internas" className="md:col-span-2"><Textarea rows={2} {...register("internalNotes")} /></Field>
        </div>
      </Card>

      <Card title="Medidas" description="Captura sólo las que apliquen. Los tamaños comerciales (2 plazas, King…) se definen después en el detalle del producto.">
        <div className="grid grid-cols-2 gap-4 p-5 md:grid-cols-6">
          <Field label="Unidad"><Select {...register("dimensionUnit")}><option value="cm">cm</option><option value="mm">mm</option><option value="m">m</option><option value="in">pulgadas</option></Select></Field>
          {(["length", "width", "height", "depth", "diameter"] as const).map((k) => (
            <Field key={k} label={{ length: "Largo", width: "Ancho", height: "Alto", depth: "Profundidad", diameter: "Diámetro" }[k]}>
              <Input type="number" step="0.1" min={0} {...register(k)} />
            </Field>
          ))}
          <Field label="Medidas especiales" className="col-span-2 md:col-span-6" hint="Ej. «Medidas a la medida bajo pedido»"><Input {...register("specialDimensions")} /></Field>
        </div>
      </Card>

      {canPrice ? (
        <Card title="Costos y precio" description="Define si el precio se calcula a partir del costo o si existe un precio comercial fijo; nunca se aplican ambos.">
          <div className="grid gap-4 p-5 md:grid-cols-3">
            <Field label="Cómo se determina el precio" className="md:col-span-3">
              <div className="grid gap-2 sm:grid-cols-2">
                {[["COST_PLUS", "A partir del costo", "Costo + incremento o margen"], ["FIXED_PRICE", "Precio comercial fijo", "Las características suman ajustes al precio"]].map(([v, t, d]) => (
                  <label key={v} className="flex cursor-pointer gap-3 rounded-xl border border-line bg-white p-3 has-[:checked]:border-coffee has-[:checked]:ring-1 has-[:checked]:ring-coffee">
                    <input type="radio" value={v} {...register("pricingMode")} className="mt-1 accent-[#402622]" />
                    <span><span className="block text-sm font-medium">{t}</span><span className="text-xs text-stone">{d}</span></span>
                  </label>
                ))}
              </div>
            </Field>
            <Field label="Costo base de fabricación" hint="Puede variar por tamaño." error={errors.baseCost?.message}><CurrencyInput {...register("baseCost")} /></Field>
            {mode === "FIXED_PRICE" && <Field label="Precio comercial fijo" error={errors.fixedPrice?.message}><CurrencyInput {...register("fixedPrice")} /></Field>}
            {mode === "COST_PLUS" && (
              <>
                <Field label="Estrategia de ganancia (opcional)" hint="Vacío = usa la configuración general.">
                  <Select {...register("markupStrategy")}><option value="">Usar configuración general</option>{Object.entries(markupStrategy).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
                </Field>
                <Field label="Porcentaje" error={errors.markupPercent?.message}><PercentageInput {...register("markupPercent")} /></Field>
              </>
            )}
            <Field label="Costo de embalaje"><CurrencyInput {...register("packagingCost")} /></Field>
            <Field label="Embalaje se maneja como" className="md:col-span-2"><Select {...register("packagingMode")}>{Object.entries(chargeMode).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
            <Field label="Costo de flete"><CurrencyInput {...register("freightCost")} /></Field>
            <Field label="Flete se maneja como" className="md:col-span-2"><Select {...register("freightMode")}>{Object.entries(chargeMode).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
            <Field label="Costos especiales"><CurrencyInput {...register("specialCost")} /></Field>
            <Field label="Nota de costos especiales" className="md:col-span-2"><Input {...register("specialCostNotes")} /></Field>
          </div>
        </Card>
      ) : (
        <Alert tone="info">Los costos y precios los captura una persona con permiso para administrar precios.</Alert>
      )}

      <div className="sticky bottom-0 -mx-4 flex justify-end gap-2 border-t border-line bg-ivory/95 px-4 py-3 backdrop-blur md:-mx-8 md:px-8">
        <Button variant="outline" onClick={() => router.back()}>Cancelar</Button>
        <Button type="submit" loading={save.isPending} disabled={product && !isDirty}>{product ? "Guardar cambios" : "Crear producto"}</Button>
      </div>
    </form>
  );
}
