"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import type { Commercial, Company, DocumentTemplates, Term } from "@/types/api";
import { markupStrategy } from "@/lib/labels";
import { PageHeader } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, PercentageInput, Select, Textarea } from "@/components/ui/field";
import { Alert, Card, LoadingSkeleton } from "@/components/ui/feedback";
import { Tabs } from "@/components/ui/tabs";
import { FileUploader, Thumb } from "@/components/catalog/media";

function CompanyTab({ data }: { data: Company }) {
  const qc = useQueryClient();
  const [v, setV] = React.useState({ ...data, logoFileId: data.logo?.id ?? null as number | null, logoUrl: data.logo?.url });
  const save = useMutation({
    mutationFn: () => api("/settings/company", { method: "PATCH", body: { tradeName: v.tradeName, legalName: v.legalName || null, phone: v.phone || null, email: v.email || null, address: v.address || null, rfc: v.rfc || null, taxInfo: v.taxInfo || null, website: v.website || null, logoFileId: v.logoFileId, version: data.version } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["settings"] }); toast.success("Datos de la empresa guardados"); },
  });
  const f = (k: "tradeName" | "legalName" | "phone" | "email" | "address" | "rfc" | "taxInfo" | "website", label: string, cls = "") =>
    <Field label={label} className={cls}><Input value={(v[k] as string) ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></Field>;
  return (
    <Card actions={<Button loading={save.isPending} onClick={() => save.mutate()}>Guardar</Button>} title="Identidad de la empresa" description="Aparece en el encabezado y pie de las cotizaciones.">
      <div className="grid gap-4 p-5 md:grid-cols-2">
        {f("tradeName", "Nombre comercial")}{f("legalName", "Razón social")}{f("phone", "Teléfono")}{f("email", "Correo")}{f("website", "Sitio web")}{f("rfc", "RFC")}
        {f("address", "Dirección", "md:col-span-2")}{f("taxInfo", "Datos fiscales (informativos)", "md:col-span-2")}
        <Field label="Logotipo (PNG o JPG)" className="md:col-span-2">
          {v.logoUrl ? <div className="flex items-center gap-4"><Thumb url={v.logoUrl} alt="Logotipo" className="h-16 w-40 object-contain" /><Button variant="ghost" size="sm" onClick={() => setV({ ...v, logoFileId: null, logoUrl: undefined })}>Quitar</Button></div>
            : <FileUploader purpose="LOGO" label="Subir logotipo oficial" accept="image/png,image/jpeg" onUploaded={(file) => setV({ ...v, logoFileId: file.id, logoUrl: file.url })} />}
        </Field>
      </div>
    </Card>
  );
}

function CommercialTab({ data }: { data: Commercial }) {
  const qc = useQueryClient();
  const [v, setV] = React.useState({ taxRate: String(data.taxRate), markupStrategy: data.markupStrategy ?? "", markupPercent: data.markupPercent != null ? String(data.markupPercent) : "",
    maxDiscountPercent: String(data.maxDiscountPercent), quotationValidityDays: String(data.quotationValidityDays), advancePercent: String(data.advancePercent),
    defaultManufacturingDays: data.defaultManufacturingDays != null ? String(data.defaultManufacturingDays) : "", allowCustomerCredit: data.allowCustomerCredit, freightTaxable: data.freightTaxable });
  const [error, setError] = React.useState<string | null>(null);
  const save = useMutation({
    mutationFn: () => api("/settings/commercial", { method: "PATCH", body: { taxRate: Number(v.taxRate), markupStrategy: v.markupStrategy || null, markupPercent: v.markupPercent === "" ? null : Number(v.markupPercent),
      maxDiscountPercent: Number(v.maxDiscountPercent), quotationValidityDays: Number(v.quotationValidityDays), advancePercent: Number(v.advancePercent),
      defaultManufacturingDays: v.defaultManufacturingDays === "" ? null : Number(v.defaultManufacturingDays), allowCustomerCredit: v.allowCustomerCredit, freightTaxable: v.freightTaxable, version: data.version } }),
    meta: { silent: true },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["settings"] }); qc.invalidateQueries({ queryKey: ["pricing"] }); toast.success("Configuración comercial guardada"); setError(null); },
    onError: (e: ApiError) => setError(e.message),
  });
  const example = Number(v.markupPercent) || 0;
  return (
    <Card actions={<Button loading={save.isPending} onClick={() => save.mutate()}>Guardar</Button>} title="Configuración comercial">
      <div className="space-y-5 p-5">
        {error && <Alert tone="danger">{error}</Alert>}
        {!data.markupConfigured && <Alert tone="warning" title="Estrategia de ganancia pendiente">Mientras no se defina, los productos «a partir del costo» no podrán cotizarse. Captúrala cuando Barbaro la confirme.</Alert>}
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Estrategia de ganancia"><Select value={v.markupStrategy} onChange={(e) => setV({ ...v, markupStrategy: e.target.value })}><option value="">Pendiente de definir</option>{Object.entries(markupStrategy).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
          <Field label="Porcentaje"><PercentageInput value={v.markupPercent} disabled={!v.markupStrategy} onChange={(e) => setV({ ...v, markupPercent: e.target.value })} /></Field>
          <div className="rounded-lg bg-ivory p-3 text-xs text-stone">
            Ejemplo con costo de $10,000:<br />
            {v.markupStrategy === "MARKUP_ON_COST" && <>Incremento {example}% → precio <b>${(10000 * (1 + example / 100)).toLocaleString("es-MX")}</b></>}
            {v.markupStrategy === "MARGIN_ON_SALE" && (example < 100 ? <>Margen {example}% → precio <b>${(10000 / (1 - example / 100)).toLocaleString("es-MX", { maximumFractionDigits: 2 })}</b></> : "El margen debe ser menor a 100%")}
            {!v.markupStrategy && "Sin estrategia definida"}
          </div>
          <Field label="IVA"><PercentageInput value={v.taxRate} onChange={(e) => setV({ ...v, taxRate: e.target.value })} /></Field>
          <Field label="Anticipo predeterminado" hint="Valor inicial pendiente de validación"><PercentageInput value={v.advancePercent} onChange={(e) => setV({ ...v, advancePercent: e.target.value })} /></Field>
          <Field label="Descuento máximo permitido"><PercentageInput value={v.maxDiscountPercent} onChange={(e) => setV({ ...v, maxDiscountPercent: e.target.value })} /></Field>
          <Field label="Vigencia de cotizaciones (días)"><Input type="number" min={1} value={v.quotationValidityDays} onChange={(e) => setV({ ...v, quotationValidityDays: e.target.value })} /></Field>
          <Field label="Tiempo de fabricación predeterminado (días)"><Input type="number" min={0} value={v.defaultManufacturingDays} onChange={(e) => setV({ ...v, defaultManufacturingDays: e.target.value })} /></Field>
          <Field label="Moneda / zona horaria"><Input value={`${data.currency} · ${data.timezone}`} disabled /></Field>
        </div>
        <Checkbox label="El flete y el embalaje causan IVA" checked={v.freightTaxable} onChange={(e) => setV({ ...v, freightTaxable: e.target.checked })} />
        <Checkbox label="Permitir pagos mayores al saldo (saldo a favor del cliente)" description="Desactivado por defecto: el sistema rechaza cobros que excedan el saldo." checked={v.allowCustomerCredit} onChange={(e) => setV({ ...v, allowCustomerCredit: e.target.checked })} />
      </div>
    </Card>
  );
}

function DocumentsTab({ data }: { data: DocumentTemplates }) {
  const qc = useQueryClient();
  const [v, setV] = React.useState({ ...data, quotationNext: String(data.quotationNext), orderNext: String(data.orderNext), footerNote: data.footerNote ?? "" });
  const [terms, setTerms] = React.useState<Term[]>(data.terms);
  const [error, setError] = React.useState<string | null>(null);
  const save = useMutation({
    mutationFn: () => api("/settings/document-templates", { method: "PATCH", body: { quotationPrefix: v.quotationPrefix, quotationPadding: v.quotationPadding, quotationNext: Number(v.quotationNext),
      orderPrefix: v.orderPrefix, orderPadding: v.orderPadding, orderNext: Number(v.orderNext), footerNote: v.footerNote || null, terms: terms.map((t) => ({ id: t.id ?? null, title: t.title, body: t.body, active: t.active })) } }),
    meta: { silent: true },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["settings"] }); toast.success("Plantilla de documentos guardada"); setError(null); },
    onError: (e: ApiError) => setError(e.message),
  });
  const upd = (i: number, patch: Partial<Term>) => setTerms((t) => t.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  return (
    <Card actions={<Button loading={save.isPending} onClick={() => save.mutate()}>Guardar</Button>} title="Folios y condiciones comerciales" description="Las condiciones se copian a cada cotización al emitirla.">
      <div className="space-y-5 p-5">
        {error && <Alert tone="danger">{error}</Alert>}
        <div className="grid gap-4 md:grid-cols-6">
          <Field label="Prefijo cotizaciones"><Input value={v.quotationPrefix} className="uppercase" onChange={(e) => setV({ ...v, quotationPrefix: e.target.value.toUpperCase() })} /></Field>
          <Field label="Dígitos"><Input type="number" min={1} max={10} value={v.quotationPadding} onChange={(e) => setV({ ...v, quotationPadding: Number(e.target.value) })} /></Field>
          <Field label="Siguiente número" hint="No puede disminuir"><Input type="number" value={v.quotationNext} onChange={(e) => setV({ ...v, quotationNext: e.target.value })} /></Field>
          <Field label="Prefijo pedidos"><Input value={v.orderPrefix} className="uppercase" onChange={(e) => setV({ ...v, orderPrefix: e.target.value.toUpperCase() })} /></Field>
          <Field label="Dígitos"><Input type="number" min={1} max={10} value={v.orderPadding} onChange={(e) => setV({ ...v, orderPadding: Number(e.target.value) })} /></Field>
          <Field label="Siguiente número"><Input type="number" value={v.orderNext} onChange={(e) => setV({ ...v, orderNext: e.target.value })} /></Field>
        </div>
        <p className="text-xs text-stone">Ejemplo de folio: <span className="num">{v.quotationPrefix}-{String(v.quotationNext).padStart(v.quotationPadding, "0")}</span></p>
        <Alert tone="warning">Los textos iniciales están marcados «pendiente de validar». Las condiciones definitivas deben ser proporcionadas o aprobadas por Barbaro.</Alert>
        <div className="space-y-3">
          {terms.map((t, i) => (
            <div key={t.id ?? `n${i}`} className="rounded-xl border border-line bg-white p-4">
              <div className="flex flex-wrap items-end gap-3">
                <Field label={`Condición ${i + 1}`} className="min-w-[240px] flex-1"><Input value={t.title} onChange={(e) => upd(i, { title: e.target.value })} /></Field>
                <Checkbox label="Activa" checked={t.active} onChange={(e) => upd(i, { active: e.target.checked })} />
                <Button variant="ghost" size="icon" aria-label="Subir" disabled={i === 0} onClick={() => setTerms((x) => { const c = [...x]; [c[i - 1], c[i]] = [c[i], c[i - 1]]; return c; })}><ArrowUp className="h-4 w-4" /></Button>
                <Button variant="ghost" size="icon" aria-label="Bajar" disabled={i === terms.length - 1} onClick={() => setTerms((x) => { const c = [...x]; [c[i + 1], c[i]] = [c[i], c[i + 1]]; return c; })}><ArrowDown className="h-4 w-4" /></Button>
                <Button variant="ghost" size="icon" className="text-danger" aria-label="Eliminar" onClick={() => setTerms((x) => x.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
              </div>
              <Textarea className="mt-3" rows={3} value={t.body} onChange={(e) => upd(i, { body: e.target.value })} aria-label={`Texto de la condición ${i + 1}`} />
            </div>
          ))}
          <Button variant="outline" size="sm" onClick={() => setTerms((t) => [...t, { title: "", body: "", active: true }])}><Plus className="h-4 w-4" />Agregar condición</Button>
        </div>
        <Field label="Nota al pie del PDF"><Input value={v.footerNote} onChange={(e) => setV({ ...v, footerNote: e.target.value })} /></Field>
      </div>
    </Card>
  );
}

export default function SettingsPage() {
  const company = useQuery({ queryKey: ["settings", "company"], queryFn: () => api<Company>("/settings/company") });
  const commercial = useQuery({ queryKey: ["settings", "commercial"], queryFn: () => api<Commercial>("/settings/commercial") });
  const docs = useQuery({ queryKey: ["settings", "documents"], queryFn: () => api<DocumentTemplates>("/settings/document-templates") });
  return (
    <>
      <PageHeader title="Configuración general" description="Identidad de la empresa, reglas comerciales y documentos." />
      <Tabs tabs={[
        { value: "empresa", label: "Empresa", content: company.data ? <CompanyTab key={company.data.version} data={company.data} /> : <LoadingSkeleton /> },
        { value: "comercial", label: "Comercial", content: commercial.data ? <CommercialTab key={commercial.data.version} data={commercial.data} /> : <LoadingSkeleton /> },
        { value: "documentos", label: "Documentos y condiciones", content: docs.data ? <DocumentsTab data={docs.data} /> : <LoadingSkeleton /> },
      ]} />
    </>
  );
}
