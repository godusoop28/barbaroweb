"use client";

import * as React from "react";
import { Download, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { api, download } from "@/lib/api";
import type { PdfOptions } from "@/types/api";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/field";
import { Modal } from "@/components/ui/overlay";

type Key = keyof PdfOptions;
const COMMON: [Key, string][] = [
  ["logo", "Logotipo"], ["whatsapp", "WhatsApp del cliente"], ["photos", "Fotografías de los productos"], ["category", "Categoría"],
  ["measures", "Medidas"], ["materials", "Materiales"], ["manufacturingTime", "Tiempo de fabricación"], ["freight", "Flete desglosado"],
  ["packaging", "Embalaje desglosado"], ["conditions", "Condiciones de venta"], ["notes", "Observaciones"],
];
const ORDER_ONLY: [Key, string][] = [["paymentHistory", "Historial de pagos"], ["paymentDetails", "Detalle de cada pago (método y referencia)"]];

/**
 * Opciones de lo que se muestra en el PDF, con vista previa generada por el servidor.
 * Los costos nunca forman parte del documento; estas opciones sólo ocultan información comercial.
 */
export function PdfOptionsDialog({ open, onOpenChange, kind, id, folio, options, onSaved }: {
  open: boolean; onOpenChange: (v: boolean) => void; kind: "quotations" | "orders"; id: number; folio: string; options: PdfOptions; onSaved: (o: PdfOptions) => void;
}) {
  const fields = kind === "orders" ? [...COMMON, ...ORDER_ONLY] : COMMON;
  const [v, setV] = React.useState<PdfOptions>(options);
  const [url, setUrl] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const fileName = `${kind === "orders" ? "Pedido" : "Cotizacion"}_${folio}.pdf`;

  const render = React.useCallback(async (opts: PdfOptions) => {
    setLoading(true);
    try {
      const res = await api<Response>(`/${kind}/${id}/pdf-preview`, { method: "POST", body: opts, raw: true });
      const next = URL.createObjectURL(await res.blob());
      setUrl((old) => { if (old) URL.revokeObjectURL(old); return next; });
    } catch (e) {
      toast.error("No se pudo generar la vista previa", { description: (e as Error).message });
    } finally {
      setLoading(false);
    }
  }, [kind, id]);

  React.useEffect(() => { if (open) { setV(options); void render(options); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const toggle = (k: Key, on: boolean) => { const next = { ...v, [k]: on }; setV(next); void render(next); };
  const save = async (thenDownload: boolean) => {
    setSaving(true);
    try {
      await api(`/${kind}/${id}/pdf-options`, { method: "PUT", body: v });
      onSaved(v);
      if (thenDownload) await download(`/${kind}/${id}/pdf`, fileName);
      else toast.success("Opciones del PDF guardadas");
    } catch (e) {
      toast.error("No se pudo guardar", { description: (e as Error).message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange} title={`PDF · ${folio}`} description="Elige qué se muestra. Los costos internos nunca aparecen en el documento." size="xl"
      footer={<>
        <Button variant="outline" onClick={() => onOpenChange(false)}>Cerrar</Button>
        <Button variant="outline" loading={saving} onClick={() => save(false)}>Guardar opciones</Button>
        <Button loading={saving} onClick={() => save(true)}><Download className="h-4 w-4" />Guardar y descargar</Button>
      </>}>
      <div className="grid gap-5 lg:grid-cols-[240px_minmax(0,1fr)]">
        <div className="space-y-2.5">
          {fields.map(([k, label]) => <Checkbox key={k} label={label} checked={!!v[k]} onChange={(e) => toggle(k, e.target.checked)} />)}
          <Button variant="ghost" size="sm" className="mt-2" onClick={() => render(v)} loading={loading}><RefreshCw className="h-4 w-4" />Actualizar vista previa</Button>
        </div>
        <div className="relative min-h-[60vh] rounded-lg border border-line bg-ivory">
          {url && <iframe src={url} title="Vista previa del PDF" className="h-[66vh] w-full rounded-lg" />}
          {loading && <div className="absolute inset-0 flex items-center justify-center bg-ivory/60 text-sm text-stone">Generando vista previa…</div>}
        </div>
      </div>
    </Modal>
  );
}
