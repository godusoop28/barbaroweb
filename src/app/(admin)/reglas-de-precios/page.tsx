"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { money } from "@/lib/format";
import { baseType, legacyRuleType, ruleType, unitName } from "@/lib/labels";
import type { BaseType, Page, PricingRule, ProductListItem, RuleType } from "@/types/api";
import { PageHeader } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Checkbox, CurrencyInput, Field, Input, PercentageInput, Select, Textarea } from "@/components/ui/field";
import { Alert, StatusBadge } from "@/components/ui/feedback";
import { Drawer } from "@/components/ui/overlay";
import { DataTable, FilterBar, SearchInput } from "@/components/ui/data-table";
import { useAllMaterials } from "@/hooks/use-catalog";
import { useSession } from "@/providers/session";

/** Base permitida por tipo de regla (el servidor valida la misma combinación). */
const BASES: Record<string, string[]> = {
  UNIT_PRICE: ["NONE"], PERCENTAGE: ["MATERIAL_UNIT_PRICE", "REFERENCE_PRICE"], FIXED_AMOUNT: ["NONE"], PER_UNIT: ["CONSUMED_QUANTITY"], NO_CHANGE: ["NONE"],
};

function RuleForm({ rule, onDone }: { rule?: PricingRule; onDone: () => void }) {
  const qc = useQueryClient();
  const mats = useAllMaterials();
  const legacy = rule?.legacy ?? false;
  const [v, setV] = React.useState({
    name: rule?.name ?? "", description: rule?.description ?? "", materialId: rule?.materialId ? String(rule.materialId) : "", productId: rule?.productId ? String(rule.productId) : "",
    ruleType: (legacy ? "PERCENTAGE" : rule?.ruleType ?? "PERCENTAGE") as RuleType, baseType: legacy ? "MATERIAL_UNIT_PRICE" : rule?.baseType ?? "MATERIAL_UNIT_PRICE",
    value: rule ? String(rule.value) : "", referencePrice: rule?.referencePrice != null ? String(rule.referencePrice) : "", active: rule?.active ?? true,
  });
  const [productQ, setProductQ] = React.useState(rule?.productCode ?? "");
  const products = useQuery({ queryKey: ["products", "rule-scope", productQ], enabled: productQ.length > 1,
    queryFn: () => api<Page<ProductListItem>>("/products", { query: { q: productQ, size: 8 } }).then((p) => p.content) });
  const [error, setError] = React.useState<string | null>(null);
  const material = mats.data?.find((m) => String(m.id) === v.materialId);
  const save = useMutation({
    mutationFn: () => {
      const body = {
        name: v.name, description: v.description || null, materialId: Number(v.materialId) || null, productId: v.productId ? Number(v.productId) : null,
        ruleType: v.ruleType, baseType: v.baseType, value: v.ruleType === "NO_CHANGE" ? 0 : Number(v.value),
        referencePrice: v.baseType === "REFERENCE_PRICE" ? Number(v.referencePrice) || null : null, active: v.active, version: rule?.version,
      };
      return rule ? api(`/pricing/rules/${rule.id}`, { method: "PATCH", body }) : api("/pricing/rules", { method: "POST", body });
    },
    meta: { silent: true },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["rules"] }); qc.invalidateQueries({ queryKey: ["materials"] }); toast.success("Regla guardada"); onDone(); },
    onError: (e: ApiError) => setError(e.message),
  });
  const setType = (t: RuleType) => setV({ ...v, ruleType: t, baseType: BASES[t][0] as BaseType });
  const unit = material ? unitName[material.unitCode] ?? material.unitCode : "unidad";
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setError(null); save.mutate(); }}>
      {error && <Alert tone="danger">{error}</Alert>}
      {legacy && <Alert tone="warning" title="Regla histórica">Este tipo de regla ({legacyRuleType[rule!.ruleType] ?? rule!.ruleType}) ya no se usa. Al guardar se convertirá en una regla vigente.</Alert>}
      <Field label="Nombre de la regla" required><Input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} placeholder="Ej. Nogal — precio autorizado" /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Material" required hint="Una regla activa por material (y por producto, si se limita).">
          <Select value={v.materialId} onChange={(e) => setV({ ...v, materialId: e.target.value })}>
            <option value="">Selecciona…</option>
            {mats.data?.map((m) => <option key={m.id} value={m.id}>{m.name} · {m.materialTypeName}</option>)}
          </Select>
        </Field>
        <Field label="Limitar a un producto (opcional)" hint={v.productId ? "La regla del producto sustituye a la general." : "Vacío = todos los productos."}>
          <div className="flex gap-2">
            <Input value={productQ} onChange={(e) => { setProductQ(e.target.value.toUpperCase()); setV({ ...v, productId: "" }); }} placeholder="Código del producto" list="rule-products" className="num" />
            {v.productId && <Button variant="ghost" size="sm" onClick={() => { setV({ ...v, productId: "" }); setProductQ(""); }}>Quitar</Button>}
          </div>
          {!v.productId && products.data && products.data.length > 0 && (
            <ul className="mt-1 max-h-40 overflow-y-auto rounded-lg border border-line bg-white text-sm">
              {products.data.map((p) => <li key={p.id}><button type="button" className="w-full px-3 py-1.5 text-left hover:bg-ivory" onClick={() => { setV({ ...v, productId: String(p.id) }); setProductQ(p.baseCode); }}>{p.baseCode} <span className="text-xs text-stone">{p.categoryName}</span></button></li>)}
            </ul>
          )}
        </Field>
      </div>
      {material && (
        <p className="rounded-lg bg-ivory px-3 py-2 text-xs text-stone">
          Precio capturado del material: <b className="num text-charcoal">{material.unitPrice != null ? `${money(material.unitPrice)} por ${unit.toLowerCase()}` : "pendiente"}</b>
        </p>
      )}
      <Field label="Tipo de regla" required>
        <div className="grid gap-2">
          {Object.entries(ruleType).map(([k, r]) => (
            <label key={k} className="flex cursor-pointer gap-3 rounded-xl border border-line bg-white p-3 has-[:checked]:border-coffee has-[:checked]:ring-1 has-[:checked]:ring-coffee">
              <input type="radio" name="ruleType" value={k} checked={v.ruleType === k} onChange={() => setType(k as RuleType)} className="mt-1 accent-[#402622]" />
              <span><span className="block text-sm font-medium">{r.label}</span><span className="text-xs text-stone">{r.help}</span></span>
            </label>
          ))}
        </div>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Base del cálculo" required>
          <Select value={v.baseType} onChange={(e) => setV({ ...v, baseType: e.target.value as typeof v.baseType })} disabled={BASES[v.ruleType].length === 1}>
            {BASES[v.ruleType].map((b) => <option key={b} value={b}>{baseType[b]}</option>)}
          </Select>
        </Field>
        {v.ruleType === "PERCENTAGE" && <Field label="Porcentaje" required><PercentageInput value={v.value} onChange={(e) => setV({ ...v, value: e.target.value })} /></Field>}
        {v.ruleType === "UNIT_PRICE" && <Field label={`Precio autorizado por ${unit.toLowerCase()}`} required><CurrencyInput value={v.value} onChange={(e) => setV({ ...v, value: e.target.value })} /></Field>}
        {v.ruleType === "FIXED_AMOUNT" && <Field label="Importe fijo por producto" required><CurrencyInput value={v.value} onChange={(e) => setV({ ...v, value: e.target.value })} /></Field>}
        {v.ruleType === "PER_UNIT" && <Field label={`Importe por ${unit.toLowerCase()} consumido`} required><CurrencyInput value={v.value} onChange={(e) => setV({ ...v, value: e.target.value })} /></Field>}
        {v.baseType === "REFERENCE_PRICE" && <Field label="Precio de referencia por unidad" required><CurrencyInput value={v.referencePrice} onChange={(e) => setV({ ...v, referencePrice: e.target.value })} /></Field>}
      </div>
      <Field label="Descripción"><Textarea rows={2} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} /></Field>
      <Checkbox label="Regla activa" checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} />
      <div className="flex justify-end gap-2"><Button variant="outline" onClick={onDone}>Cancelar</Button><Button type="submit" loading={save.isPending}>Guardar</Button></div>
    </form>
  );
}

export default function PricingRulesPage() {
  const { can } = useSession();
  const mats = useAllMaterials();
  const [q, setQ] = React.useState("");
  const [materialId, setMaterialId] = React.useState("");
  const [active, setActive] = React.useState("true");
  const [page, setPage] = React.useState(0);
  const [edit, setEdit] = React.useState<{ open: boolean; r?: PricingRule }>({ open: false });
  React.useEffect(() => setPage(0), [q, materialId, active]);
  const query = useQuery({ queryKey: ["rules", { q, materialId, active, page }], placeholderData: (p) => p, queryFn: () => api<Page<PricingRule>>("/pricing/rules", { query: { q, materialId, active, page } }) });
  const columns: ColumnDef<PricingRule, unknown>[] = [
    { accessorKey: "name", header: "Regla", cell: ({ row }) => <span className="font-medium">{row.original.name}{row.original.legacy && <span className="ml-2"><StatusBadge label="Histórica" tone="warning" /></span>}</span> },
    { id: "material", header: "Material", cell: ({ row }) => <span>{row.original.materialName ?? "—"}<span className="block text-xs text-stone">{row.original.materialTypeName}</span></span> },
    { accessorKey: "summary", header: "Efecto", cell: ({ getValue }) => <span className="text-stone">{getValue<string>()}</span> },
    { id: "scope", header: "Alcance", cell: ({ row }) => row.original.productCode ? <span className="num text-xs">{row.original.productCode}</span> : <span className="text-xs text-stone">Todos los productos</span> },
    { id: "s", header: "Estado", cell: ({ row }) => <StatusBadge label={row.original.active ? "Activa" : "Inactiva"} tone={row.original.active ? "success" : "neutral"} /> },
  ];
  return (
    <>
      <PageHeader title="Reglas de precios" description="Una regla por material, con base explícita: precio autorizado, porcentaje, importe fijo o por unidad consumida."
        actions={can("PRICING_MANAGE") && <Button onClick={() => setEdit({ open: true })}><Plus className="h-4 w-4" />Nueva regla</Button>} />
      <Alert tone="warning" className="mb-5">Los porcentajes y precios reales deben ser proporcionados y validados por Barbaro antes de cotizar con ellos.</Alert>
      <div className="card">
        <FilterBar>
          <SearchInput value={q} onChange={setQ} placeholder="Buscar regla" className="sm:w-72" />
          <Select value={materialId} onChange={(e) => setMaterialId(e.target.value)} className="sm:w-64" aria-label="Material"><option value="">Todos los materiales</option>{mats.data?.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select>
          <Select value={active} onChange={(e) => setActive(e.target.value)} className="sm:w-36" aria-label="Estado"><option value="true">Activas</option><option value="false">Inactivas</option><option value="">Todas</option></Select>
        </FilterBar>
        <DataTable columns={columns} data={query.data?.content} loading={query.isFetching} error={query.error ? (query.error as Error).message : null} onRetry={() => query.refetch()}
          page={page} totalPages={query.data?.totalPages} totalElements={query.data?.totalElements} onPageChange={setPage}
          onRowClick={can("PRICING_MANAGE") ? (r) => setEdit({ open: true, r }) : undefined} rowKey={(r) => r.id} />
      </div>
      <Drawer open={edit.open} onOpenChange={(o) => !o && setEdit({ open: false })} title={edit.r ? "Editar regla" : "Nueva regla de precio"} width="max-w-2xl">
        {edit.open && <RuleForm rule={edit.r} onDone={() => setEdit({ open: false })} />}
      </Drawer>
    </>
  );
}
