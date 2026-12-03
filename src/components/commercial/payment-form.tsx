"use client";

import * as React from "react";
import { useMutation } from "@tanstack/react-query";
import { FileCheck2, X } from "lucide-react";
import { api, ApiError, newIdempotencyKey } from "@/lib/api";
import { money, todayISO } from "@/lib/format";
import { paymentMethod } from "@/lib/labels";
import type { FileDto, Payment } from "@/types/api";
import { Button } from "@/components/ui/button";
import { CurrencyInput, Field, Input, Select, Textarea } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { FileUploader } from "@/components/catalog/media";

/**
 * Registro de cobro o pago. Envía una llave de idempotencia por formulario para que un doble clic
 * o un reintento de red nunca registre dos veces el mismo movimiento.
 */
export function PaymentForm({ orderId, type, balance, assignments, defaultAssignmentId, onSaved, onCancel }: {
  orderId: number; type: "customer" | "supplier"; balance?: number;
  assignments?: { id: number; label: string; balance?: number }[]; defaultAssignmentId?: number;
  onSaved: (p: Payment) => void; onCancel: () => void;
}) {
  const [key] = React.useState(newIdempotencyKey);
  const [v, setV] = React.useState({ paymentDate: todayISO(), amount: "", method: "TRANSFER", reference: "", notes: "", orderSupplierId: defaultAssignmentId ? String(defaultAssignmentId) : "" });
  const [file, setFile] = React.useState<FileDto | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const assignment = assignments?.find((a) => String(a.id) === v.orderSupplierId);
  const max = type === "supplier" ? assignment?.balance : balance;
  const save = useMutation({
    mutationFn: () => api<Payment>(`/orders/${orderId}/${type === "customer" ? "customer" : "supplier"}-payments`, {
      method: "POST", headers: { "Idempotency-Key": key },
      body: { paymentDate: v.paymentDate, amount: Number(v.amount), method: v.method, reference: v.reference || null, notes: v.notes || null, attachmentId: file?.id ?? null,
        orderSupplierId: type === "supplier" ? Number(v.orderSupplierId) : null },
    }),
    meta: { silent: true },
    onSuccess: onSaved,
    onError: (e: ApiError) => setError(e.message),
  });
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const amount = Number(v.amount);
    if (!amount || amount <= 0) return setError("Indica un importe mayor a cero.");
    if (!/^\d+(\.\d{1,2})?$/.test(v.amount)) return setError("Usa máximo dos decimales.");
    if (type === "supplier" && !v.orderSupplierId) return setError("Selecciona el proveedor.");
    if (max !== undefined && amount > max) return setError(`El importe supera el saldo pendiente (${money(max)}). No se permiten sobrepagos.`);
    save.mutate();
  };
  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {error && <Alert tone="danger">{error}</Alert>}
      {type === "supplier" && (
        <Field label="Proveedor del pedido" required>
          <Select value={v.orderSupplierId} onChange={(e) => setV({ ...v, orderSupplierId: e.target.value })}>
            <option value="">Selecciona…</option>
            {assignments?.map((a) => <option key={a.id} value={a.id}>{a.label}{a.balance !== undefined ? ` · saldo ${money(a.balance)}` : ""}</option>)}
          </Select>
        </Field>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Fecha del pago" required><Input type="date" value={v.paymentDate} max={todayISO()} onChange={(e) => setV({ ...v, paymentDate: e.target.value })} /></Field>
        <Field label="Importe" required hint={max !== undefined ? `Saldo pendiente: ${money(max)}` : undefined}><CurrencyInput value={v.amount} onChange={(e) => setV({ ...v, amount: e.target.value })} autoFocus /></Field>
        <Field label="Método" required><Select value={v.method} onChange={(e) => setV({ ...v, method: e.target.value })}>{Object.entries(paymentMethod).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
        <Field label="Referencia bancaria"><Input value={v.reference} onChange={(e) => setV({ ...v, reference: e.target.value })} maxLength={120} /></Field>
      </div>
      <Field label="Observaciones"><Textarea rows={2} value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} /></Field>
      <Field label="Comprobante (privado)">
        {file ? (
          <div className="flex items-center justify-between rounded-lg border border-line bg-white px-3 py-2 text-sm">
            <span className="flex items-center gap-2"><FileCheck2 className="h-4 w-4 text-success" />{file.originalName}</span>
            <button type="button" onClick={() => setFile(null)} aria-label="Quitar comprobante" className="text-stone"><X className="h-4 w-4" /></button>
          </div>
        ) : <FileUploader purpose="PAYMENT_RECEIPT" label="Adjuntar comprobante" onUploaded={setFile} />}
      </Field>
      <p className="text-xs text-stone">El tipo de movimiento (anticipo, abono o liquidación) se determina automáticamente según el saldo.</p>
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" loading={save.isPending}>Registrar {type === "customer" ? "abono" : "pago"}</Button>
      </div>
    </form>
  );
}
