"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, UserRound, X } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { Customer, DuplicateWarning } from "@/types/api";
import { useCustomerSearch } from "@/hooks/use-catalog";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { Modal } from "@/components/ui/overlay";
import { useSession } from "@/providers/session";

export type CustomerFormValues = { firstName: string; lastName: string; tradeName: string; legalName: string; whatsapp: string; email: string; address: string; city: string; state: string; postalCode: string; rfc: string; taxRegime: string; taxNotes: string; notes: string };
export const emptyCustomer: CustomerFormValues = { firstName: "", lastName: "", tradeName: "", legalName: "", whatsapp: "", email: "", address: "", city: "", state: "", postalCode: "", rfc: "", taxRegime: "", taxNotes: "", notes: "" };

/** Formulario de cliente con detección de posibles duplicados (advertencia, no bloqueo). */
export function CustomerForm({ initial, customerId, onSaved, onCancel }: { initial?: CustomerFormValues; customerId?: number; onSaved: (c: Customer) => void; onCancel?: () => void }) {
  const qc = useQueryClient();
  const [v, setV] = React.useState<CustomerFormValues>(initial ?? emptyCustomer);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [dups, setDups] = React.useState<DuplicateWarning[]>([]);
  const [version, setVersion] = React.useState<number | undefined>();
  React.useEffect(() => {
    const t = setTimeout(() => {
      if (!v.firstName && !v.whatsapp && !v.email) return setDups([]);
      api<DuplicateWarning[]>("/customers/duplicates", { query: { excludeId: customerId, firstName: v.firstName, lastName: v.lastName, whatsapp: v.whatsapp, email: v.email } })
        .then(setDups).catch(() => undefined);
    }, 500);
    return () => clearTimeout(t);
  }, [v.firstName, v.lastName, v.whatsapp, v.email, customerId]);
  React.useEffect(() => {
    if (customerId) api<Customer>(`/customers/${customerId}`).then((c) => setVersion(c.version)).catch(() => undefined);
  }, [customerId]);
  const save = useMutation({
    mutationFn: () => {
      const body = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x.trim() === "" ? null : x.trim()]));
      return customerId ? api<Customer>(`/customers/${customerId}`, { method: "PATCH", body: { ...body, version } }) : api<Customer>("/customers", { method: "POST", body });
    },
    meta: { silent: true },
    onSuccess: (c) => { qc.invalidateQueries({ queryKey: ["customers"] }); qc.invalidateQueries({ queryKey: ["customer", c.id] }); onSaved(c); },
    onError: (e: ApiError) => setErrors(e.fieldErrors.length ? Object.fromEntries(e.fieldErrors.map((f) => [f.field, f.message])) : { _: e.message }),
  });
  const f = (k: keyof CustomerFormValues, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, cls = "") => (
    <Field label={label} error={errors[k]} className={cls} required={k === "firstName"}>
      <Input value={v[k]} invalid={!!errors[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} {...props} />
    </Field>
  );
  return (
    <form onSubmit={(e) => { e.preventDefault(); setErrors({}); if (!v.firstName.trim()) return setErrors({ firstName: "Escribe el nombre." }); save.mutate(); }} className="space-y-4" noValidate>
      {errors._ && <Alert tone="danger">{errors._}</Alert>}
      {dups.length > 0 && (
        <Alert tone="warning" title="Posible cliente duplicado">
          <ul className="mt-1 space-y-0.5">{dups.map((d) => <li key={d.id}>{d.reason}: <b>{d.displayName}</b> {d.whatsapp && `· WhatsApp `} {d.email && `· ${d.email}`}</li>)}</ul>
        </Alert>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {f("firstName", "Nombre")}{f("lastName", "Apellidos")}
        {f("whatsapp", "WhatsApp", { type: "tel" })}{f("email", "Correo", { type: "email" })}
        {f("tradeName", "Nombre comercial")}{f("legalName", "Razón social")}
        {f("address", "Dirección", {}, "sm:col-span-2")}
        {f("city", "Ciudad")}{f("state", "Estado")}
        {f("postalCode", "Código postal", { inputMode: "numeric", maxLength: 5 })}{f("rfc", "RFC (informativo)", { maxLength: 13, className: "uppercase" })}
        <Field label="Observaciones" className="sm:col-span-2"><Textarea rows={2} value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} /></Field>
      </div>
      <div className="flex justify-end gap-2">
        {onCancel && <Button variant="outline" onClick={onCancel}>Cancelar</Button>}
        <Button type="submit" loading={save.isPending}>{customerId ? "Guardar cambios" : "Registrar cliente"}</Button>
      </div>
    </form>
  );
}

export type CustomerRefValue = { id: number; name: string; whatsapp?: string; email?: string };

/** Alta rápida desde la cotización: basta con el nombre; WhatsApp y correo son opcionales. */
function QuickCustomerForm({ initialName, onSaved, onCancel }: { initialName: string; onSaved: (c: Customer) => void; onCancel: () => void }) {
  const qc = useQueryClient();
  const [v, setV] = React.useState({ name: initialName, whatsapp: "", email: "" });
  const [error, setError] = React.useState<string | null>(null);
  const save = useMutation({
    mutationFn: () => api<Customer>("/customers/quick", { method: "POST", body: { name: v.name.trim(), whatsapp: v.whatsapp.trim() || null, email: v.email.trim() || null } }),
    meta: { silent: true },
    onSuccess: (c) => { qc.invalidateQueries({ queryKey: ["customers"] }); onSaved(c); },
    onError: (e: ApiError) => setError(e.message),
  });
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setError(null); if (!v.name.trim()) return setError("Escribe el nombre del cliente."); save.mutate(); }} noValidate>
      {error && <Alert tone="danger">{error}</Alert>}
      <Field label="Nombre del cliente" required><Input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} autoFocus /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="WhatsApp"><Input type="tel" value={v.whatsapp} onChange={(e) => setV({ ...v, whatsapp: e.target.value })} /></Field>
        <Field label="Correo"><Input type="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} /></Field>
      </div>
      <p className="text-xs text-stone">Podrás completar el resto de sus datos después en «Clientes».</p>
      <div className="flex justify-end gap-2"><Button variant="outline" onClick={onCancel}>Cancelar</Button><Button type="submit" loading={save.isPending}>Registrar y seleccionar</Button></div>
    </form>
  );
}

const toRef = (c: Customer): CustomerRefValue => ({ id: c.id, name: c.displayName, whatsapp: c.whatsapp, email: c.email });

export function CustomerSelector({ value, onChange }: { value?: CustomerRefValue | null; onChange: (c: CustomerRefValue | null) => void }) {
  const { can } = useSession();
  const [q, setQ] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const [creating, setCreating] = React.useState(false);
  const results = useCustomerSearch(q);
  const canCreate = can("CUSTOMERS_MANAGE", "QUOTATIONS_CREATE");
  if (value) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-sand/50 text-coffee"><UserRound className="h-4 w-4" /></span>
          <div><p className="font-medium">{value.name}</p><p className="text-xs text-stone">{[value.whatsapp && `WhatsApp ${value.whatsapp}`, value.email].filter(Boolean).join(" · ") || "Sin datos de contacto"}</p></div>
        </div>
        <Button variant="ghost" size="sm" onClick={() => onChange(null)}><X className="h-4 w-4" />Cambiar</Button>
      </div>
    );
  }
  return (
    <div className="relative">
      <div className="flex gap-2">
        <Input placeholder="Buscar cliente por nombre, WhatsApp o correo" value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} aria-label="Buscar cliente" />
        {canCreate && <Button variant="outline" onClick={() => setCreating(true)}><Plus className="h-4 w-4" />Cliente nuevo</Button>}
      </div>
      {open && q.trim() && (
        <ul className="absolute z-20 mt-1 max-h-72 w-full overflow-y-auto rounded-xl border border-line bg-warm p-1 shadow-xl" role="listbox">
          {results.data?.map((c) => (
            <li key={c.id}>
              <button type="button" className="w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-sand/40" onClick={() => { onChange(toRef(c)); setOpen(false); }}>
                <span className="block font-medium">{c.displayName}</span>
                <span className="text-xs text-stone">{[c.whatsapp, c.email, c.city].filter(Boolean).join(" · ")}</span>
              </button>
            </li>
          ))}
          {results.data && results.data.length === 0 && <li className="px-3 py-2 text-sm text-stone">Sin coincidencias.</li>}
          {canCreate && (
            <li><button type="button" className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-coffee hover:bg-sand/40" onClick={() => { setCreating(true); setOpen(false); }}>
              <Plus className="h-4 w-4" />Crear cliente «{q.trim()}»</button></li>
          )}
        </ul>
      )}
      <Modal open={creating} onOpenChange={setCreating} title="Cliente nuevo">
        {creating && <QuickCustomerForm initialName={q.trim()} onCancel={() => setCreating(false)} onSaved={(c) => { onChange(toRef(c)); setCreating(false); setQ(""); }} />}
      </Modal>
    </div>
  );
}
