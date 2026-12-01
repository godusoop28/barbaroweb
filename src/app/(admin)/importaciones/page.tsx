"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError, download } from "@/lib/api";
import { dateTime } from "@/lib/format";
import type { ImportJob, Page } from "@/types/api";
import { PageHeader } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/field";
import { Alert, Card, StatusBadge } from "@/components/ui/feedback";
import { ConfirmDialog } from "@/components/ui/overlay";
import { cn } from "@/lib/utils";

const TYPES = [["PRODUCTS", "Productos"], ["CATEGORIES", "Categorías"], ["MATERIALS", "Materiales"], ["CUSTOMERS", "Clientes"], ["SUPPLIERS", "Proveedores"]] as const;
const ACTION: Record<string, { label: string; tone: "success" | "info" | "danger" | "neutral" }> = { NEW: { label: "Nuevo", tone: "success" }, UPDATE: { label: "Actualizar", tone: "info" }, SKIP: { label: "Se omite (ya existe)", tone: "neutral" }, ERROR: { label: "Error", tone: "danger" } };

export default function ImportsPage() {
  const qc = useQueryClient();
  const [type, setType] = React.useState<string>("PRODUCTS");
  const [mode, setMode] = React.useState("CREATE_ONLY");
  const [job, setJob] = React.useState<ImportJob | null>(null);
  const [confirm, setConfirm] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const history = useQuery({ queryKey: ["imports"], queryFn: () => api<Page<ImportJob>>("/imports") });
  const preview = useMutation({
    mutationFn: (file: File) => { const fd = new FormData(); fd.append("file", file); return api<ImportJob>("/imports/preview", { method: "POST", body: fd, query: { type, mode } }); },
    meta: { silent: true },
    onSuccess: (j) => { setJob(j); qc.invalidateQueries({ queryKey: ["imports"] }); },
    onError: (e: ApiError) => toast.error("No se pudo leer el archivo", { description: e.message }),
  });
  const run = useMutation({
    mutationFn: () => api<ImportJob>("/imports/confirm", { method: "POST", body: { jobId: job!.id } }),
    onSuccess: (j) => { setJob(j); setConfirm(false); qc.invalidateQueries(); toast.success("Importación terminada", { description: `${j.createdCount} nuevos · ${j.updatedCount} actualizados · ${j.skippedCount} omitidos` }); },
  });
  const step = !job ? 1 : job.status === "PREVIEW" ? 2 : 3;
  return (
    <>
      <PageHeader title="Importación de datos" description="Carga información existente desde Excel con vista previa antes de guardar." />
      <ol className="mb-5 flex flex-wrap gap-2 text-sm">
        {["Elegir y cargar archivo", "Revisar vista previa", "Resultado"].map((s, i) => (
          <li key={s} className={cn("rounded-full border px-3 py-1", step === i + 1 ? "border-coffee bg-coffee text-warm" : step > i + 1 ? "border-success/30 bg-success-soft text-success" : "border-line text-stone")}>{i + 1}. {s}</li>
        ))}
      </ol>
      {step === 1 && (
        <Card title="1. Tipo de información y archivo">
          <div className="grid gap-5 p-5 md:grid-cols-2">
            <div className="space-y-4">
              <Field label="¿Qué vas a importar?"><Select value={type} onChange={(e) => setType(e.target.value)}>{TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
              <Field label="Si un registro ya existe"><Select value={mode} onChange={(e) => setMode(e.target.value)}><option value="CREATE_ONLY">Omitirlo (sólo crear nuevos)</option><option value="CREATE_AND_UPDATE">Actualizarlo con los datos del archivo</option></Select></Field>
              <Button variant="outline" onClick={() => download(`/imports/templates/${type}`, `Plantilla_${type}.xlsx`).catch((e) => toast.error((e as Error).message))}><Download className="h-4 w-4" />Descargar plantilla Excel</Button>
            </div>
            <div>
              <input ref={fileRef} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) preview.mutate(f); e.target.value = ""; }} aria-label="Archivo Excel" />
              <button type="button" disabled={preview.isPending} onClick={() => fileRef.current?.click()} className="flex h-full min-h-40 w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-sand bg-white p-6 text-sm text-stone hover:border-taupe">
                <Upload className="h-6 w-6" /><span className="font-medium text-charcoal">{preview.isPending ? "Validando…" : "Cargar archivo .xlsx"}</span>
                <span className="text-xs">Máximo 5 MB y 5,000 filas. No se ejecutan macros ni se interpretan fórmulas.</span>
              </button>
            </div>
          </div>
          <div className="px-5 pb-5"><Alert tone="info">Los archivos históricos con formatos complejos (celdas combinadas, varias tablas por hoja) pueden requerir limpiarse primero: una fila por registro y los encabezados de la plantilla.</Alert></div>
        </Card>
      )}
      {job && (
        <Card title={step === 2 ? "2. Vista previa" : "3. Resultado"} description={`${job.typeName} · ${job.fileName}`}
          actions={<>
            {job.errorRows > 0 && <Button variant="outline" size="sm" onClick={() => download(`/imports/${job.id}/errors/report`, `Errores_${job.id}.xlsx`)}><FileSpreadsheet className="h-4 w-4" />Reporte de errores</Button>}
            {step === 2 && <Button size="sm" disabled={job.newRows + job.updateRows === 0} onClick={() => setConfirm(true)}>Confirmar importación</Button>}
            <Button size="sm" variant="ghost" onClick={() => setJob(null)}>{step === 3 ? "Nueva importación" : "Cancelar"}</Button>
          </>}>
          <div className="grid grid-cols-2 gap-3 border-b border-line p-5 md:grid-cols-4">
            {(step === 2 ? [["Registros", job.totalRows], ["Nuevos", job.newRows], ["A actualizar", job.updateRows], ["Con errores", job.errorRows]] : [["Creados", job.createdCount], ["Actualizados", job.updatedCount], ["Omitidos", job.skippedCount], ["Con errores", job.errorRows]]).map(([l, n]) => (
              <div key={l} className="rounded-lg bg-ivory px-4 py-3"><p className="text-xs text-stone">{l}</p><p className="num font-serif text-2xl text-coffee">{n}</p></div>
            ))}
          </div>
          <div className="max-h-[480px] overflow-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-warm"><tr className="border-b border-line text-left text-[11px] uppercase tracking-wider text-stone"><th className="px-4 py-2">Fila</th><th className="px-4 py-2">Acción</th><th className="px-4 py-2">Registro</th><th className="px-4 py-2">Observaciones</th></tr></thead>
              <tbody>{job.rows?.map((r) => (
                <tr key={r.row} className="border-b border-line/70 align-top">
                  <td className="num px-4 py-2">{r.row}</td>
                  <td className="px-4 py-2"><StatusBadge label={ACTION[r.action].label} tone={ACTION[r.action].tone} /></td>
                  <td className="px-4 py-2">{Object.values(r.values).filter(Boolean).slice(0, 3).join(" · ")}</td>
                  <td className="px-4 py-2 text-xs text-danger">{r.errors.map((e) => `${e.column ? e.column + ": " : ""}${e.message}`).join(" ")}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </Card>
      )}
      <Card title="Importaciones anteriores" className="mt-5">
        <ul className="divide-y divide-line">{history.data?.content.map((h) => (
          <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 text-sm">
            <span>{h.typeName} · {h.fileName}</span><span className="text-stone">{dateTime(h.createdAt)}</span>
            <span className="text-xs">{h.status === "COMPLETED" ? `${h.createdCount} nuevos · ${h.updatedCount} actualizados · ${h.skippedCount} omitidos` : h.status === "PREVIEW" ? "Vista previa sin confirmar" : h.status}</span>
          </li>
        ))}{!history.data?.content.length && <li className="px-5 py-4 text-sm text-stone">Sin importaciones.</li>}</ul>
      </Card>
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Confirmar importación" confirmLabel="Importar" loading={run.isPending}
        description={job ? `Se crearán ${job.newRows} registros${job.updateRows ? ` y se actualizarán ${job.updateRows}` : ""}. Las filas con error se omitirán.` : ""} onConfirm={() => run.mutate()} />
    </>
  );
}
