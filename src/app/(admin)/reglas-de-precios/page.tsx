"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { componentType, ruleType, targetType } from "@/lib/labels";
import type { Page, PricingRule, ProductDetail, ProductListItem, RuleType } from "@/types/api";
import { PageHeader } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Checkbox, CurrencyInput, Field, Input, PercentageInput, Select, Textarea } from "@/components/ui/field";
import { Alert, StatusBadge } from "@/components/ui/feedback";
import { Drawer } from "@/components/ui/overlay";
import { DataTable, FilterBar, SearchInput } from "@/components/ui/data-table";
import { useAllMaterials, useAttributes, useMaterialTypes, useUnits } from "@/hooks/use-catalog";
import { useSession } from "@/providers/session";

function RuleForm({ rule, onDone }: { rule?: PricingRule; onDone: () => void }) {
  const qc = useQueryClient();
  const attrs = useAttributes();
  const mats = useAllMaterials();
  const types = useMaterialTypes();
  const units = useUnits();
  const products = useQuery({ queryKey: ["products", "all-min"], queryFn: () => api<Page<ProductListItem>>("/products", { query: { size: 100 } }).then((p) => p.content) });
  const [v, setV] = React.useState({
    name: rule?.name ?? "", description: rule?.description ?? "", targetType: rule?.targetType ?? "OPTION", optionId: rule?.optionId ? String(rule.optionId) : "",
    materialId: rule?.materialId ? String(rule.materialId) : "", gradeId: rule?.gradeId ? String(rule.gradeId) : "", productId: rule?.productId ? String(rule.productId) : "",
    sizeId: rule?.sizeId ? String(rule.sizeId) : "", ruleType: (rule?.ruleType ?? "PERCENTAGE") as RuleType, baseType: rule?.baseType ?? "BASE_COST",
    componentType: rule?.componentType ?? "WOOD", value: rule ? String(rule.value) : "", unitCode: rule?.unitCode ?? "", priority: rule ? String(rule.priority) : "100",
    stackable: rule?.stackable ?? false, active: rule?.active ?? true,
  });
  const product = useQuery({ queryKey: ["product", Number(v.productId)], enabled: !!v.productId, queryFn: () => api<ProductDetail>(`/products/${v.productId}`) });
  const [error, setError] = React.useState<string | null>(null);
  const save = useMutation({
    mutationFn: () => {
      const body = {
        name: v.name, description: v.description || null, targetType: v.targetType,
        optionId: v.targetType === "OPTION" ? Number(v.optionId) || null : null, materialId: v.targetType === "MATERIAL" ? Number(v.materialId) || null : null,
        gradeId: v.targetType === "GRADE" ? Number(v.gradeId) || null : null, productId: v.productId ? Number(v.productId) : null, sizeId: v.sizeId ? Number(v.sizeId) : null,
        ruleType: v.ruleType, baseType: v.ruleType === "PERCENTAGE" ? v.baseType : null,
        componentType: (v.ruleType === "PERCENTAGE" && v.baseType === "COMPONENT") || v.ruleType === "REPLACE_COMPONENT" ? v.componentType : null,
        value: ["NO_CHANGE", "MATERIAL_SUBSTITUTION"].includes(v.ruleType) ? 0 : Number(v.value || 0), unitCode: v.ruleType === "PER_UNIT" ? v.unitCode || null : null,
        priority: Number(v.priority) || 100, stackable: v.stackable, active: v.active, version: rule?.version,
      };
      return rule ? api(`/pricing/rules/${rule.id}`, { method: "PATCH", body }) : api("/pricing/rules", { method: "POST", body });
    },
    meta: { silent: true },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["rules"] }); qc.invalidateQueries({ queryKey: ["pricing"] }); toast.success("Regla guardada"); onDone(); },
    onError: (e: ApiError) => setError(e.message),
  });
  const isPct = v.ruleType === "PERCENTAGE" || v.ruleType === "PERCENT_OF_UNIT_PRICE";
  const needsValue = !["NO_CHANGE", "MATERIAL_SUBSTITUTION"].includes(v.ruleType);
  const needsComponent = (v.ruleType === "PERCENTAGE" && v.baseType === "COMPONENT") || v.ruleType === "REPLACE_COMPONENT";
  return (
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); setError(null); save.mutate(); }}>
      {error && <Alert tone="danger">{error}</Alert>}
      <Field label="Nombre de la regla" required><Input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} placeholder="Ej. Nogal +15% sobre costo base" /></Field>
      <fieldset className="space-y-3 rounded-xl border border-line bg-white p-4">
        <legend className="px-1 text-sm font-medium">1. ¿A qué se aplica?</legend>
        <Field label="Tipo de objetivo"><Select value={v.targetType} onChange={(e) => setV({ ...v, targetType: e.target.value as typeof v.targetType })}>{Object.entries(targetType).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
        {v.targetType === "OPTION" && <Field label="Opción"><Select value={v.optionId} onChange={(e) => setV({ ...v, optionId: e.target.value })}><option value="">Selecciona…</option>{attrs.data?.map((a) => <optgroup key={a.id} label={a.name}>{a.options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</optgroup>)}</Select></Field>}
        {v.targetType === "MATERIAL" && <Field label="Material"><Select value={v.materialId} onChange={(e) => setV({ ...v, materialId: e.target.value })}><option value="">Selecciona…</option>{mats.data?.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.code})</option>)}</Select></Field>}
        {v.targetType === "GRADE" && <Field label="Rango comercial" hint="Aplica a todos los materiales de ese rango."><Select value={v.gradeId} onChange={(e) => setV({ ...v, gradeId: e.target.value })}><option value="">Selecciona…</option>{types.data?.map((t) => <optgroup key={t.id} label={t.name}>{t.grades.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</optgroup>)}</Select></Field>}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Sólo para el producto" hint="Vacío = todos los productos"><Select value={v.productId} onChange={(e) => setV({ ...v, productId: e.target.value, sizeId: "" })}><option value="">Todos</option>{products.data?.map((p) => <option key={p.id} value={p.id}>{p.baseCode} — {p.name}</option>)}</Select></Field>
          <Field label="Sólo para el tamaño"><Select value={v.sizeId} disabled={!v.productId} onChange={(e) => setV({ ...v, sizeId: e.target.value })}><option value="">Todos</option>{product.data?.sizes.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
        </div>
      </fieldset>
      <fieldset className="space-y-3 rounded-xl border border-line bg-white p-4">
        <legend className="px-1 text-sm font-medium">2. ¿Cómo cambia el precio?</legend>
        <Field label="Tipo de regla" hint={ruleType[v.ruleType].help}><Select value={v.ruleType} onChange={(e) => setV({ ...v, ruleType: e.target.value as RuleType })}>{Object.entries(ruleType).map(([k, r]) => <option key={k} value={k}>{r.label}</option>)}</Select></Field>
        {v.ruleType === "PERCENTAGE" && <Field label="Se aplica sobre"><Select value={v.baseType} onChange={(e) => setV({ ...v, baseType: e.target.value })}><option value="BASE_COST">El costo base completo</option><option value="COMPONENT">Un componente del costo</option></Select></Field>}
        {needsComponent && <Field label="Componente"><Select value={v.componentType} onChange={(e) => setV({ ...v, componentType: e.target.value })}>{Object.entries(componentType).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>}
        {needsValue && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={isPct ? "Porcentaje" : v.ruleType === "PER_UNIT" ? "Pesos por unidad" : "Importe"}>{isPct ? <PercentageInput value={v.value} onChange={(e) => setV({ ...v, value: e.target.value })} /> : <CurrencyInput value={v.value} onChange={(e) => setV({ ...v, value: e.target.value })} />}</Field>
            {v.ruleType === "PER_UNIT" && <Field label="Unidad esperada" hint="Debe coincidir con el consumo"><Select value={v.unitCode} onChange={(e) => setV({ ...v, unitCode: e.target.value })}><option value="">Cualquiera</option>{units.data?.map((u) => <option key={u.code} value={u.code}>{u.name}</option>)}</Select></Field>}
          </div>
        )}
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Prioridad" hint="Orden de aplicación entre reglas acumulables (menor primero)"><Input type="number" value={v.priority} onChange={(e) => setV({ ...v, priority: e.target.value })} /></Field>
        <div className="space-y-2 pt-6"><Checkbox label="Acumulable" description="Puede sumarse con otras reglas del mismo alcance." checked={v.stackable} onChange={(e) => setV({ ...v, stackable: e.target.checked })} /><Checkbox label="Activa" checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} /></div>
      </div>
      <Field label="Notas"><Textarea rows={2} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} /></Field>
      <Alert tone="info">Las reglas más específicas (producto + tamaño) prevalecen sobre las generales. Si dos reglas no acumulables chocan en el mismo alcance, el sistema no permite guardarlas.</Alert>
      <div className="flex justify-end gap-2"><Button variant="outline" onClick={onDone}>Cancelar</Button><Button type="submit" loading={save.isPending}>Guardar regla</Button></div>
    </form>
  );
}

export default function PricingRulesPage() {
  const { can } = useSession();
  const [q, setQ] = React.useState("");
  const [tt, setTt] = React.useState("");
  const [active, setActive] = React.useState("true");
  const [page, setPage] = React.useState(0);
  const [edit, setEdit] = React.useState<{ open: boolean; r?: PricingRule }>({ open: false });
  React.useEffect(() => setPage(0), [q, tt, active]);
  const query = useQuery({ queryKey: ["rules", { q, tt, active, page }], placeholderData: (p) => p, queryFn: () => api<Page<PricingRule>>("/pricing/rules", { query: { q, targetType: tt, active, page } }) });
  const columns: ColumnDef<PricingRule, unknown>[] = [
    { accessorKey: "name", header: "Regla", cell: ({ getValue }) => <span className="font-medium">{getValue<string>()}</span> },
    { id: "target", header: "Aplica a", cell: ({ row }) => <span>{row.original.targetName}<span className="block text-xs text-stone">{row.original.targetGroup}</span></span> },
    { accessorKey: "summary", header: "Efecto", cell: ({ getValue }) => <span className="text-stone">{getValue<string>()}</span> },
    { id: "scope", header: "Alcance", cell: ({ row }) => row.original.productName ? <span className="text-xs">{row.original.productName}{row.original.sizeName && ` · ${row.original.sizeName}`}</span> : <span className="text-xs text-stone">Todos los productos</span> },
    { id: "s", header: "Estado", cell: ({ row }) => <StatusBadge label={row.original.active ? "Activa" : "Inactiva"} tone={row.original.active ? "success" : "neutral"} /> },
  ];
  return (
    <>
      <PageHeader title="Reglas de precios" description="Configura cómo cada madera, tela o material modifica el costo, sin fórmulas ni código."
        actions={can("PRICING_MANAGE") && <Button onClick={() => setEdit({ open: true })}><Plus className="h-4 w-4" />Nueva regla</Button>} />
      <Alert tone="warning" className="mb-5">Los porcentajes, precios por metro y consumos reales deben ser proporcionados y validados por BÁRBARO antes de cotizar con ellos.</Alert>
      <div className="card">
        <FilterBar>
          <SearchInput value={q} onChange={setQ} placeholder="Buscar regla" className="sm:w-72" />
          <Select value={tt} onChange={(e) => setTt(e.target.value)} className="sm:w-56" aria-label="Objetivo"><option value="">Todos los objetivos</option>{Object.entries(targetType).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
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
