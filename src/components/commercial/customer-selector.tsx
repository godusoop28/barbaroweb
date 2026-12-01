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

export type CustomerFormValues = { firstName: string; lastName: string; tradeName: string; legalName: string; phone: string; whatsapp: string; email: string; address: string; city: string; state: string; postalCode: string; rfc: string; taxRegime: string; taxNotes: string; notes: string };
export const emptyCustomer: CustomerFormValues = { firstName: "", lastName: "", tradeName: "", legalName: "", phone: "", whatsapp: "", email: "", address: "", city: "", state: "", postalCode: "", rfc: "", taxRegime: "", taxNotes: "", notes: "" };

/** Formulario de cliente con detección de posibles duplicados (advertencia, no bloqueo). */
export function CustomerForm({ initial, customerId, onSaved, onCancel }: { initial?: CustomerFormValues; customerId?: number; onSaved: (c: Customer) => void; onCancel?: () => void }) {
  const qc = useQueryClient();
  const [v, setV] = React.useState<CustomerFormValues>(initial ?? emptyCustomer);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [dups, setDups] = React.useState<DuplicateWarning[]>([]);
  const [version, setVersion] = React.useState<number | undefined>();
  React.useEffect(() => {
    const t = setTimeout(() => {
      if (!v.firstName && !v.phone && !v.email) return setDups([]);
      api<DuplicateWarning[]>("/customers/duplicates", { query: { excludeId: customerId, firstName: v.firstName, lastName: v.lastName, phone: v.phone, email: v.email } })
        .then(setDups).catch(() => undefined);
    }, 500);
    return () => clearTimeout(t);
  }, [v.firstName, v.lastName, v.phone, v.email, customerId]);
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
          <ul className="mt-1 space-y-0.5">{dups.map((d) => <li key={d.id}>{d.reason}: <b>{d.displayName}</b> {d.phone && `· ${d.phone}`} {d.email && `· ${d.email}`}</li>)}</ul>
        </Alert>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {f("firstName", "Nombre")}{f("lastName", "Apellidos")}
        {f("phone", "Teléfono", { type: "tel" })}{f("whatsapp", "WhatsApp", { type: "tel" })}
        {f("email", "Correo", { type: "email" }, "sm:col-span-2")}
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

export function CustomerSelector({ value, onChange }: { value?: { id: number; name: string; phone?: string; email?: string } | null; onChange: (c: { id: number; name: string; phone?: string; email?: string } | null) => void }) {
  const { can } = useSession();
  const [q, setQ] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const [creating, setCreating] = React.useState(false);
  const results = useCustomerSearch(q);
  if (value) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-sand/50 text-coffee"><UserRound className="h-4 w-4" /></span>
          <div><p className="font-medium">{value.name}</p><p className="text-xs text-stone">{[value.phone, value.email].filter(Boolean).join(" · ") || "Sin datos de contacto"}</p></div>
        </div>
        <Button variant="ghost" size="sm" onClick={() => onChange(null)}><X className="h-4 w-4" />Cambiar</Button>
      </div>
    );
  }
  return (
    <div className="relative">
      <div className="flex gap-2">
        <Input placeholder="Buscar cliente por nombre, teléfono o correo" value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} aria-label="Buscar cliente" />
        {can("CUSTOMERS_MANAGE") && <Button variant="outline" onClick={() => setCreating(true)}><Plus className="h-4 w-4" />Nuevo</Button>}
      </div>
      {open && (results.data?.length ?? 0) > 0 && (
        <ul className="absolute z-20 mt-1 max-h-72 w-full overflow-y-auto rounded-xl border border-line bg-warm p-1 shadow-xl" role="listbox">
          {results.data!.map((c) => (
            <li key={c.id}>
              <button type="button" className="w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-sand/40" onClick={() => { onChange({ id: c.id, name: c.displayName, phone: c.phone, email: c.email }); setOpen(false); }}>
                <span className="block font-medium">{c.displayName}</span>
                <span className="text-xs text-stone">{[c.phone, c.email, c.city].filter(Boolean).join(" · ")}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <Modal open={creating} onOpenChange={setCreating} title="Registrar cliente" size="lg">
        <CustomerForm onCancel={() => setCreating(false)} onSaved={(c) => { onChange({ id: c.id, name: c.displayName, phone: c.phone, email: c.email }); setCreating(false); }} />
      </Modal>
    </div>
  );
}
