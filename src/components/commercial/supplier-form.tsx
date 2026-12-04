"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/api";
import type { Supplier } from "@/types/api";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { serviceType } from "@/lib/labels";
import { Alert } from "@/components/ui/feedback";

export function SupplierForm({ supplier, onSaved, onCancel }: { supplier?: Supplier; onSaved: (s: Supplier) => void; onCancel: () => void }) {
  const qc = useQueryClient();
  const [v, setV] = React.useState({
    tradeName: supplier?.tradeName ?? "", legalName: supplier?.legalName ?? "", contactName: supplier?.contactName ?? "", phone: supplier?.phone ?? "",
    email: supplier?.email ?? "", address: supplier?.address ?? "", specialties: supplier?.specialties ?? "", paymentTerms: supplier?.paymentTerms ?? "",
    leadTimeDays: supplier?.leadTimeDays != null ? String(supplier.leadTimeDays) : "", notes: supplier?.notes ?? "", serviceType: supplier?.serviceType ?? "",
  });
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const save = useMutation({
    mutationFn: () => {
      const body = { ...Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x.trim() || null])), leadTimeDays: v.leadTimeDays ? Number(v.leadTimeDays) : null, version: supplier?.version };
      return supplier ? api<Supplier>(`/suppliers/${supplier.id}`, { method: "PATCH", body }) : api<Supplier>("/suppliers", { method: "POST", body });
    },
    meta: { silent: true },
    onSuccess: (s) => { qc.invalidateQueries({ queryKey: ["suppliers"] }); qc.invalidateQueries({ queryKey: ["supplier", s.id] }); onSaved(s); },
    onError: (e: ApiError) => setErrors(e.fieldErrors.length ? Object.fromEntries(e.fieldErrors.map((f) => [f.field, f.message])) : { _: e.message }),
  });
  const f = (k: keyof typeof v, label: string, cls = "", props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <Field label={label} className={cls} error={errors[k]} required={k === "tradeName"}><Input value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} {...props} /></Field>
  );
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setErrors({}); if (!v.tradeName.trim()) return setErrors({ tradeName: "Escribe el nombre comercial." }); save.mutate(); }} noValidate>
      {errors._ && <Alert tone="danger">{errors._}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        {f("tradeName", "Nombre comercial")}{f("legalName", "Razón social")}{f("contactName", "Contacto")}{f("phone", "Teléfono", "", { type: "tel" })}
        {f("email", "Correo", "", { type: "email" })}{f("leadTimeDays", "Tiempo de entrega (días)", "", { type: "number", min: 0 })}
        {f("address", "Dirección", "sm:col-span-2")}{f("specialties", "Especialidades", "sm:col-span-2")}{f("paymentTerms", "Condiciones de pago", "sm:col-span-2")}
        <Field label="Servicio" className="sm:col-span-2" error={errors.serviceType} hint="Clasifica al proveedor sin depender de su nombre (p. ej. el flete es servicio de flete).">
          <Select value={v.serviceType} onChange={(e) => setV({ ...v, serviceType: e.target.value })}><option value="">Sin clasificar</option>{Object.entries(serviceType).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
        </Field>
        <Field label="Observaciones" className="sm:col-span-2"><Textarea rows={2} value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} /></Field>
      </div>
      <div className="flex justify-end gap-2"><Button variant="outline" onClick={onCancel}>Cancelar</Button><Button type="submit" loading={save.isPending}>Guardar</Button></div>
    </form>
  );
}
