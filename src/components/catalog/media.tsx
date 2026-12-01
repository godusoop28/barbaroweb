"use client";

import * as React from "react";
import { ImageOff, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError, fileUrl } from "@/lib/api";
import type { FileDto } from "@/types/api";
import { cn } from "@/lib/utils";

export type Purpose = "PRODUCT_IMAGE" | "CATEGORY_IMAGE" | "MATERIAL_IMAGE" | "OPTION_IMAGE" | "LOGO" | "PAYMENT_RECEIPT";

/** Sube un archivo a la API (validación real de tipo y tamaño en el servidor). */
export function FileUploader({ purpose, onUploaded, accept, label = "Subir archivo", className, multiple }: {
  purpose: Purpose; onUploaded: (f: FileDto) => void; accept?: string; label?: string; className?: string; multiple?: boolean;
}) {
  const [busy, setBusy] = React.useState(false);
  const ref = React.useRef<HTMLInputElement>(null);
  const defaultAccept = purpose === "PAYMENT_RECEIPT" ? "image/jpeg,image/png,image/webp,application/pdf" : "image/jpeg,image/png,image/webp";
  const maxMb = purpose === "PAYMENT_RECEIPT" ? 10 : 8;
  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      for (const file of Array.from(files)) {
        if (file.size > maxMb * 1024 * 1024) {
          toast.error(`«${file.name}» supera ${maxMb} MB.`);
          continue;
        }
        const fd = new FormData();
        fd.append("file", file);
        const dto = await api<FileDto>("/files/upload", { method: "POST", body: fd, query: { purpose } });
        onUploaded(dto);
      }
    } catch (e) {
      toast.error("No se pudo subir el archivo", { description: (e as ApiError).message });
    } finally {
      setBusy(false);
      if (ref.current) ref.current.value = "";
    }
  };
  return (
    <div className={className}>
      <input ref={ref} type="file" className="sr-only" accept={accept ?? defaultAccept} multiple={multiple} onChange={(e) => upload(e.target.files)} aria-label={label} />
      <button type="button" disabled={busy} onClick={() => ref.current?.click()}
        onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void upload(e.dataTransfer.files); }}
        className="flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-sand bg-white px-4 py-5 text-sm text-stone transition hover:border-taupe hover:bg-ivory disabled:opacity-60">
        {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Upload className="h-5 w-5" />}
        <span className="font-medium text-charcoal">{busy ? "Subiendo…" : label}</span>
        <span className="text-xs">{purpose === "PAYMENT_RECEIPT" ? "JPG, PNG, WEBP o PDF" : "JPG, PNG o WEBP"} · máx. {maxMb} MB · también puedes arrastrarlo aquí</span>
      </button>
    </div>
  );
}

export function Thumb({ url, alt, className, rounded = "rounded-lg" }: { url?: string | null; alt: string; className?: string; rounded?: string }) {
  const src = fileUrl(url);
  const [failed, setFailed] = React.useState(false);
  if (!src || failed) {
    return <div className={cn("flex items-center justify-center bg-ivory text-sand", rounded, className)} aria-label={`${alt} (sin fotografía)`}><ImageOff className="h-5 w-5" /></div>;
  }
  return <img src={src} alt={alt} loading="lazy" decoding="async" onError={() => setFailed(true)} className={cn("bg-ivory object-cover", rounded, className)} />;
}

export function ImageGallery({ images, alt }: { images: { url?: string | null; caption?: string }[]; alt: string }) {
  const [active, setActive] = React.useState(0);
  React.useEffect(() => setActive(0), [images.length]);
  if (!images.length) return <Thumb url={null} alt={alt} className="aspect-[4/3] w-full" rounded="rounded-xl" />;
  const current = images[Math.min(active, images.length - 1)];
  return (
    <div>
      <Thumb url={current.url} alt={current.caption ?? alt} className="aspect-[4/3] w-full" rounded="rounded-xl" />
      {current.caption && <p className="mt-2 text-xs text-stone">{current.caption}</p>}
      {images.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto">
          {images.map((img, i) => (
            <button key={i} type="button" onClick={() => setActive(i)} aria-label={`Ver imagen ${i + 1}`}
              className={cn("shrink-0 rounded-lg border-2", i === active ? "border-coffee" : "border-transparent")}>
              <Thumb url={img.url} alt={`${alt} ${i + 1}`} className="h-14 w-16" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
