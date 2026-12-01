"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PackageSearch, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { date, money } from "@/lib/format";
import type { LookupResult, Page, ProductListItem, QuotationDetail } from "@/types/api";
import { PENDING_ITEM_KEY } from "@/lib/constants";
import { toNumberOrNull } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Alert, Card } from "@/components/ui/feedback";
import { CurrencyInput, Field, Input, PercentageInput, Select, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/overlay";
import { Thumb } from "@/components/catalog/media";
import { VariantConfigurator, type ConfiguredItem, type InitialConfig } from "@/components/catalog/variant-configurator";
import { useCommercial } from "@/hooks/use-catalog";
import { useSession } from "@/providers/session";
import { CustomerSelector } from "./customer-selector";

/** Partida en edición. Los importes definitivos los calcula y guarda la API. */
type Line = {
  key: string; id?: number; productId: number; sizeId: number | null; selections: { attributeId: number; optionId: number }[];
  quantity: number; discountType: "" | "PERCENT" | "AMOUNT"; discountValue: string;
  productName: string; configCode: string; imageUrl?: string; optionsText: string; unitPrice: number; description?: string;
};

let seq = 0;
const k = () => `l${++seq}`;

function ProductPicker({ onPick }: { onPick: (productId: number, initial?: InitialConfig) => void }) {
  const [q, setQ] = React.useState("");
  const [debounced, setDebounced] = React.useState("");
  React.useEffect(() => { const t = setTimeout(() => setDebounced(q.trim()), 300); return () => clearTimeout(t); }, [q]);
  const looksLikeCode = /^[A-Za-z]{2,}-\d+/.test(debounced);
  const lookup = useQuery({ queryKey: ["lookup", debounced], enabled: looksLikeCode, retry: false, queryFn: () => api<LookupResult>("/products/lookup", { query: { code: debounced } }) });
  const list = useQuery({ queryKey: ["products", "picker", debounced], enabled: debounced.length > 0, queryFn: () => api<Page<ProductListItem>>("/products", { query: { q: debounced, active: true, size: 8 } }) });
  return (
    <div className="relative">
      <div className="relative">
        <PackageSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone" />
        <Input className="pl-9" placeholder="Busca por código (ej. SOF-001-3P-NOG-PRE) o por nombre" value={q} onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (lookup.data) { onPick(lookup.data.productId, { sizeId: lookup.data.sizeId, selections: lookup.data.selections }); setQ(""); } } }}
          aria-label="Buscar producto por código o nombre" />
      </div>
      {debounced && (lookup.data || (list.data?.content.length ?? 0) > 0) && (
        <ul className="absolute z-20 mt-1 max-h-80 w-full overflow-y-auto rounded-xl border border-line bg-warm p-1 shadow-xl">
          {lookup.data && (
            <li>
              <button type="button" className="flex w-full items-center gap-3 rounded-lg bg-sand/30 px-3 py-2 text-left text-sm hover:bg-sand/50"
                onClick={() => { onPick(lookup.data!.productId, { sizeId: lookup.data!.sizeId, selections: lookup.data!.selections }); setQ(""); }}>
                <span className="num font-medium">{lookup.data.matchedCode}</span><span className="text-stone">{lookup.data.name} · configuración reconocida</span>
              </button>
            </li>
          )}
          {list.data?.content.map((p) => (
            <li key={p.id}>
              <button type="button" className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-sand/40" onClick={() => { onPick(p.id); setQ(""); }}>
                <Thumb url={p.mainImage?.url} alt={p.name} className="h-9 w-12" />
                <span><span className="num block text-xs text-stone">{p.baseCode}</span>{p.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function QuotationEditor({ quotation }: { quotation?: QuotationDetail }) {
  const router = useRouter();
  const qc = useQueryClient();
  const { can } = useSession();
  const commercial = useCommercial();
  const [customer, setCustomer] = React.useState<{ id: number; name: string; phone?: string; email?: string } | null>(quotation ? quotation.customer : null);
  const [lines, setLines] = React.useState<Line[]>(() => (quotation?.items ?? []).map((i) => ({
    key: k(), id: i.id, productId: i.productId, sizeId: i.sizeId ?? null,
    selections: i.options.filter((o) => o.attributeId && o.optionId).map((o) => ({ attributeId: o.attributeId!, optionId: o.optionId! })),
    quantity: i.quantity, discountType: i.discountType ?? "", discountValue: i.discountValue ? String(i.discountValue) : "", productName: i.productName, configCode: i.configCode,
    imageUrl: i.imageUrl, optionsText: [i.sizeName, ...i.options.map((o) => `${o.attributeName}: ${o.optionName}`)].filter(Boolean).join(" · "), unitPrice: i.unitPrice, description: i.description,
  })));
  const [h, setH] = React.useState({
    validUntil: quotation?.validUntil ?? "", deliveryAddress: quotation?.deliveryAddress ?? "", notes: quotation?.notes ?? "",
    taxRate: quotation ? String(quotation.taxRate) : "", advancePercent: quotation ? String(quotation.advancePercent) : "",
    generalDiscountType: quotation?.generalDiscountType ?? "", generalDiscountValue: quotation?.generalDiscountValue ? String(quotation.generalDiscountValue) : "",
    freightAmount: quotation ? String(quotation.freightAmount) : "", packagingAmount: quotation ? String(quotation.packagingAmount) : "",
  });
  const [configuring, setConfiguring] = React.useState<{ productId: number; initial?: InitialConfig; editKey?: string } | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [dirty, setDirty] = React.useState(false);
  const canDiscount = can("QUOTATIONS_DISCOUNT");

  React.useEffect(() => {
    if (quotation) return;
    const raw = sessionStorage.getItem(PENDING_ITEM_KEY);
    if (raw) {
      sessionStorage.removeItem(PENDING_ITEM_KEY);
      try {
        const p = JSON.parse(raw);
        setConfiguring({ productId: p.productId, initial: { sizeId: p.sizeId, selections: p.selections, quantity: p.quantity } });
      } catch { /* ignorar */ }
    }
  }, [quotation]);

  const addConfigured = (item: ConfiguredItem) => {
    const r = item.pricing;
    const line: Line = {
      key: configuring?.editKey ?? k(), productId: item.productId, sizeId: item.sizeId, selections: item.selections, quantity: item.quantity, discountType: "", discountValue: "",
      productName: r.productName, configCode: r.configCode, optionsText: [r.sizeName, ...r.selections.map((s) => `${s.attributeName}: ${s.optionName}`)].filter(Boolean).join(" · "), unitPrice: r.unitPrice,
    };
    setLines((ls) => configuring?.editKey ? ls.map((l) => (l.key === configuring.editKey ? { ...line, discountType: l.discountType, discountValue: l.discountValue } : l)) : [...ls, line]);
    setConfiguring(null);
    setDirty(true);
    toast.success("Partida agregada", { description: r.configCode });
  };

  const save = useMutation({
    mutationFn: () => {
      const body = {
        customerId: customer!.id, validUntil: h.validUntil || null, deliveryAddress: h.deliveryAddress || null, notes: h.notes || null,
        taxRate: toNumberOrNull(h.taxRate), advancePercent: toNumberOrNull(h.advancePercent),
        generalDiscountType: h.generalDiscountType || null, generalDiscountValue: toNumberOrNull(h.generalDiscountValue),
        freightAmount: h.freightAmount === "" ? null : toNumberOrNull(h.freightAmount), packagingAmount: h.packagingAmount === "" ? null : toNumberOrNull(h.packagingAmount),
        items: lines.map((l) => ({ id: l.id ?? null, productId: l.productId, sizeId: l.sizeId, selections: l.selections, quantity: l.quantity,
          discountType: l.discountType || null, discountValue: toNumberOrNull(l.discountValue), description: null })),
        version: quotation?.version,
      };
      return quotation ? api<QuotationDetail>(`/quotations/${quotation.id}`, { method: "PATCH", body }) : api<QuotationDetail>("/quotations", { method: "POST", body });
    },
    meta: { silent: true },
    onSuccess: (q) => {
      qc.setQueryData(["quotation", q.id], q);
      qc.invalidateQueries({ queryKey: ["quotations"] });
      toast.success(quotation ? "Borrador actualizado" : "Cotización creada", { description: `Folio ${q.folio} · Total ${money(q.total)}` });
      setDirty(false);
      router.push(`/cotizaciones/${q.id}`);
    },
    onError: (e: ApiError) => setError(e.message),
  });

  const preliminary = lines.reduce((a, l) => a + l.unitPrice * l.quantity, 0);
  const setHeader = (patch: Partial<typeof h>) => { setH((x) => ({ ...x, ...patch })); setDirty(true); };

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-5">
        <Card title="1. Cliente">
          <div className="p-5"><CustomerSelector value={customer} onChange={(c) => { setCustomer(c); setDirty(true); }} /></div>
        </Card>

        <Card title="2. Productos" description="Busca el mueble por código o nombre, elige la configuración y agrégalo.">
          <div className="space-y-4 p-5">
            <ProductPicker onPick={(productId, initial) => setConfiguring({ productId, initial })} />
            {lines.length === 0 ? <p className="py-6 text-center text-sm text-stone">Aún no hay partidas.</p> : (
              <ul className="divide-y divide-line rounded-xl border border-line bg-white">
                {lines.map((l, idx) => (
                  <li key={l.key} className="grid gap-3 p-4 md:grid-cols-[64px_minmax(0,1fr)_auto]">
                    <Thumb url={l.imageUrl} alt={l.productName} className="h-14 w-16" />
                    <div className="min-w-0">
                      <p className="font-medium">{idx + 1}. {l.productName}</p>
                      <p className="num text-xs text-taupe">{l.configCode}</p>
                      <p className="mt-0.5 text-xs text-stone">{l.optionsText}</p>
                      <div className="mt-3 flex flex-wrap items-end gap-3">
                        <Field label="Cantidad" className="w-24"><Input type="number" min={1} value={l.quantity} onChange={(e) => { setLines((ls) => ls.map((x) => x.key === l.key ? { ...x, quantity: Math.max(1, Number(e.target.value) || 1) } : x)); setDirty(true); }} /></Field>
                        {canDiscount && (
                          <>
                            <Field label="Descuento" className="w-32">
                              <Select value={l.discountType} onChange={(e) => { setLines((ls) => ls.map((x) => x.key === l.key ? { ...x, discountType: e.target.value as Line["discountType"] } : x)); setDirty(true); }}>
                                <option value="">Sin descuento</option><option value="PERCENT">Porcentaje</option><option value="AMOUNT">Monto</option>
                              </Select>
                            </Field>
                            {l.discountType && <Field label={l.discountType === "PERCENT" ? "%" : "$"} className="w-28"><Input type="number" min={0} step="0.01" value={l.discountValue}
                              onChange={(e) => { setLines((ls) => ls.map((x) => x.key === l.key ? { ...x, discountValue: e.target.value } : x)); setDirty(true); }} /></Field>}
                          </>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-row items-start justify-between gap-2 md:flex-col md:items-end">
                      <div className="text-right"><p className="text-xs text-stone">Precio unitario</p><p className="num font-medium">{money(l.unitPrice)}</p></div>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" aria-label="Cambiar configuración" onClick={() => setConfiguring({ productId: l.productId, initial: { sizeId: l.sizeId, selections: l.selections, quantity: l.quantity }, editKey: l.key })}><Pencil className="h-4 w-4" /></Button>
                        <Button variant="ghost" size="icon" className="text-danger" aria-label="Quitar partida" onClick={() => { setLines((ls) => ls.filter((x) => x.key !== l.key)); setDirty(true); }}><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {quotation && <p className="text-xs text-stone">Las partidas existentes conservan el precio con el que se agregaron. Usa «Actualizar precios» en el detalle para recalcularlas.</p>}
          </div>
        </Card>

        <Card title="3. Condiciones">
          <div className="grid gap-4 p-5 md:grid-cols-2">
            <Field label="Vigencia hasta" hint={`Por defecto ${commercial.data?.quotationValidityDays ?? 15} días`}><Input type="date" value={h.validUntil} onChange={(e) => setHeader({ validUntil: e.target.value })} /></Field>
            <Field label="Anticipo requerido" hint={`Por defecto ${commercial.data?.advancePercent ?? "—"}%`}><PercentageInput value={h.advancePercent} placeholder={String(commercial.data?.advancePercent ?? "")} onChange={(e) => setHeader({ advancePercent: e.target.value })} /></Field>
            {canDiscount && (
              <>
                <Field label="Descuento general" hint={`Máximo total permitido: ${commercial.data?.maxDiscountPercent ?? "—"}%`}>
                  <Select value={h.generalDiscountType} onChange={(e) => setHeader({ generalDiscountType: e.target.value })}><option value="">Sin descuento</option><option value="PERCENT">Porcentaje</option><option value="AMOUNT">Monto</option></Select>
                </Field>
                <Field label="Valor del descuento general">{h.generalDiscountType === "AMOUNT" ? <CurrencyInput value={h.generalDiscountValue} onChange={(e) => setHeader({ generalDiscountValue: e.target.value })} /> : <PercentageInput value={h.generalDiscountValue} disabled={!h.generalDiscountType} onChange={(e) => setHeader({ generalDiscountValue: e.target.value })} />}</Field>
              </>
            )}
            <Field label="Flete" hint={quotation ? `Sugerido por productos: ${money(quotation.suggestedFreight)}` : "Vacío = se toma de los productos"}><CurrencyInput value={h.freightAmount} onChange={(e) => setHeader({ freightAmount: e.target.value })} /></Field>
            <Field label="Embalaje" hint={quotation ? `Sugerido por productos: ${money(quotation.suggestedPackaging)}` : "Vacío = se toma de los productos"}><CurrencyInput value={h.packagingAmount} onChange={(e) => setHeader({ packagingAmount: e.target.value })} /></Field>
            <Field label="IVA" hint={`Configurado: ${commercial.data?.taxRate ?? 16}%`}><PercentageInput value={h.taxRate} placeholder={String(commercial.data?.taxRate ?? "")} onChange={(e) => setHeader({ taxRate: e.target.value })} /></Field>
            <Field label="Dirección de entrega" hint="Si se deja vacía se usa la del cliente"><Input value={h.deliveryAddress} onChange={(e) => setHeader({ deliveryAddress: e.target.value })} /></Field>
            <Field label="Observaciones (aparecen en el PDF)" className="md:col-span-2"><Textarea rows={3} value={h.notes} onChange={(e) => setHeader({ notes: e.target.value })} /></Field>
          </div>
        </Card>
      </div>

      <aside className="card h-fit p-5 xl:sticky xl:top-20">
        <p className="eyebrow">Resumen</p>
        {quotation && <p className="mt-1 font-serif text-2xl text-coffee">{quotation.folio}</p>}
        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between"><dt className="text-stone">Partidas</dt><dd>{lines.length}</dd></div>
          <div className="flex justify-between"><dt className="text-stone">Importe de productos (preliminar)</dt><dd className="num">{money(preliminary)}</dd></div>
          {quotation && !dirty && (
            <>
              <div className="flex justify-between"><dt className="text-stone">Descuentos</dt><dd className="num">−{money(quotation.lineDiscountsTotal + quotation.generalDiscountAmount)}</dd></div>
              <div className="flex justify-between"><dt className="text-stone">Flete y embalaje</dt><dd className="num">{money(quotation.freightAmount + quotation.packagingAmount)}</dd></div>
              <div className="flex justify-between"><dt className="text-stone">IVA</dt><dd className="num">{money(quotation.taxAmount)}</dd></div>
              <div className="flex justify-between border-t border-line pt-2 text-base font-semibold text-coffee"><dt>Total</dt><dd className="num">{money(quotation.total)}</dd></div>
              <p className="text-xs text-stone">Vigencia: {date(quotation.validUntil)}</p>
            </>
          )}
        </dl>
        {dirty && <p className="mt-3 text-xs text-warning">Hay cambios sin guardar. Los descuentos, IVA y total se calculan al guardar.</p>}
        {error && <Alert tone="danger" className="mt-3">{error}</Alert>}
        <Button className="mt-5 w-full" size="lg" disabled={!customer || lines.length === 0} loading={save.isPending} onClick={() => { setError(null); save.mutate(); }}>
          {quotation ? "Guardar borrador" : "Guardar como borrador"}
        </Button>
        <p className="mt-2 text-center text-xs text-stone">Después podrás revisar la vista previa y emitirla.</p>
      </aside>

      <Modal open={!!configuring} onOpenChange={(v) => !v && setConfiguring(null)} title="Configurar producto" size="xl">
        {configuring && <VariantConfigurator productId={configuring.productId} initial={configuring.initial} onAdd={addConfigured} addLabel={configuring.editKey ? "Actualizar partida" : "Agregar a cotización"} compactGallery />}
      </Modal>
    </div>
  );
}
