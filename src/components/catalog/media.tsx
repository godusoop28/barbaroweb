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

/** Miniatura optimizada si existe (Cloudinary), si no la URL original. */
export const thumbOf = (f?: FileDto | null) => f?.thumbUrl ?? f?.url;

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_SOURCE_MB = 25;
const MAX_UPLOAD_MB = 8;
const MAX_SIDE = 2400;

/**
 * Reduce y comprime en el navegador antes de subir (lado mayor ≤ 2400 px, WebP/JPEG calidad 0.85).
 * Si el navegador no puede procesarla o el resultado no es más ligero, se sube el original.
 */
export async function optimizeImage(file: File): Promise<File> {
  if (!IMAGE_TYPES.includes(file.type)) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size <= 1.5 * 1024 * 1024) { bitmap.close(); return file; }
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const type = file.type === "image/png" ? "image/webp" : file.type;
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, type, 0.85));
    if (!blob || blob.size >= file.size) return file;
    const ext = type === "image/webp" ? "webp" : "jpg";
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + "." + ext, { type });
  } catch {
    return file;
  }
}

function csrfToken(): string {
  const m = document.cookie.match(/(?:^|;\s*)bar_csrf=([^;]+)/);
  return m ? decodeURIComponent(m[1]) : "";
}

/** Sube con XMLHttpRequest para informar el avance. Ante sesión vencida renueva una vez y reintenta. */
export function uploadWithProgress(file: File, purpose: Purpose, onProgress: (pct: number) => void, retried = false): Promise<FileDto> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/proxy/files/upload?purpose=${purpose}`);
    xhr.setRequestHeader("X-CSRF-Token", csrfToken());
    xhr.setRequestHeader("Accept", "application/json");
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100)); };
    xhr.onerror = () => reject(new ApiError(0, "No hay conexión con el servidor. Revisa tu conexión e intenta de nuevo.", "NETWORK"));
    xhr.onload = async () => {
      if (xhr.status === 401 && !retried) {
        const ok = await fetch("/api/auth/refresh", { method: "POST", credentials: "same-origin" }).then((r) => r.ok || r.status === 409).catch(() => false);
        if (ok) return uploadWithProgress(file, purpose, onProgress, true).then(resolve, reject);
      }
      let data: { detail?: string; code?: string } & Partial<FileDto> = {};
      try { data = JSON.parse(xhr.responseText); } catch { /* sin cuerpo */ }
      if (xhr.status >= 200 && xhr.status < 300) resolve(data as FileDto);
      else reject(new ApiError(xhr.status, data.detail || (xhr.status === 413 ? "La imagen es demasiado grande." : "No se pudo subir la fotografía."), data.code));
    };
    const fd = new FormData();
    fd.append("file", file);
    xhr.send(fd);
  });
}

export type PhotoItem = { fileId: number; url: string; thumbUrl?: string; main: boolean };
type Uploading = { key: string; name: string; progress: number; error?: string; file: File; replaceId?: number };

/**
 * Fotografías del producto dentro de la ficha: vista previa, avance, reintento, reemplazo, eliminación y principal.
 * No guarda nada por sí sola: entrega la lista y la ficha la envía al guardar. Una misma imagen no se agrega dos veces.
 */
export function PhotoManager({ value, onChange, disabled }: { value: PhotoItem[]; onChange: (v: PhotoItem[]) => void; disabled?: boolean }) {
  const [uploading, setUploading] = React.useState<Uploading[]>([]);
  const input = React.useRef<HTMLInputElement>(null);
  const replaceTarget = React.useRef<number | null>(null);
  const valueRef = React.useRef(value);
  valueRef.current = value;

  const start = async (u: Uploading) => {
    setUploading((list) => [...list.filter((x) => x.key !== u.key), { ...u, progress: 0, error: undefined }]);
    try {
      const optimized = await optimizeImage(u.file);
      if (optimized.size > MAX_UPLOAD_MB * 1024 * 1024) throw new ApiError(400, `«${u.name}» sigue superando ${MAX_UPLOAD_MB} MB después de optimizarla.`);
      const dto = await uploadWithProgress(optimized, "PRODUCT_IMAGE", (p) => setUploading((list) => list.map((x) => (x.key === u.key ? { ...x, progress: p } : x))));
      const current = valueRef.current;
      if (current.some((x) => x.fileId === dto.id && x.fileId !== u.replaceId)) {
        toast.info("Esa fotografía ya está en el producto", { description: u.name });
      } else if (u.replaceId != null) {
        onChange(current.map((x) => (x.fileId === u.replaceId ? { fileId: dto.id, url: dto.url, thumbUrl: dto.thumbUrl, main: x.main } : x)));
      } else {
        onChange([...current, { fileId: dto.id, url: dto.url, thumbUrl: dto.thumbUrl, main: current.length === 0 }]);
      }
      setUploading((list) => list.filter((x) => x.key !== u.key));
    } catch (e) {
      setUploading((list) => list.map((x) => (x.key === u.key ? { ...x, error: (e as ApiError).message } : x)));
    }
  };

  const pick = (files: FileList | null) => {
    if (!files?.length) return;
    const replaceId = replaceTarget.current ?? undefined;
    replaceTarget.current = null;
    Array.from(files).slice(0, replaceId != null ? 1 : 30).forEach((file, i) => {
      if (!IMAGE_TYPES.includes(file.type) && !/\.(jpe?g|png|webp)$/i.test(file.name)) {
        toast.error(`«${file.name}» no es JPG, PNG ni WebP.`);
        return;
      }
      if (file.size > MAX_SOURCE_MB * 1024 * 1024) {
        toast.error(`«${file.name}» supera ${MAX_SOURCE_MB} MB.`);
        return;
      }
      void start({ key: `${Date.now()}-${i}-${file.name}`, name: file.name, progress: 0, file, replaceId });
    });
    if (input.current) input.current.value = "";
  };

  const setMain = (fileId: number) => onChange(value.map((x) => ({ ...x, main: x.fileId === fileId })));
  const remove = (fileId: number) => {
    const next = value.filter((x) => x.fileId !== fileId);
    if (next.length && !next.some((x) => x.main)) next[0] = { ...next[0], main: true };
    onChange(next);
  };
  const move = (fileId: number, dir: -1 | 1) => {
    const i = value.findIndex((x) => x.fileId === fileId);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= value.length) return;
    const next = [...value];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };

  return (
    <div className="space-y-3">
      <input ref={input} type="file" className="sr-only" accept="image/jpeg,image/png,image/webp" multiple onChange={(e) => pick(e.target.files)} aria-label="Seleccionar fotografías" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {value.map((img, i) => (
          <figure key={img.fileId} className={cn("overflow-hidden rounded-xl border bg-white", img.main ? "border-coffee ring-1 ring-coffee" : "border-line")}>
            <Thumb url={img.thumbUrl ?? img.url} alt={`Fotografía ${i + 1}`} className="aspect-[4/3] w-full" rounded="rounded-none" />
            <figcaption className="flex flex-wrap items-center gap-1 p-2 text-xs">
              {img.main ? <span className="rounded-full bg-coffee px-2 py-0.5 text-[11px] text-ivory">Principal</span>
                : <button type="button" disabled={disabled} className="rounded-md px-1.5 py-0.5 text-coffee hover:bg-sand/40" onClick={() => setMain(img.fileId)}>Hacer principal</button>}
              <span className="flex-1" />
              <button type="button" disabled={disabled || i === 0} className="rounded-md px-1.5 py-0.5 hover:bg-sand/40 disabled:opacity-30" aria-label="Mover a la izquierda" onClick={() => move(img.fileId, -1)}>←</button>
              <button type="button" disabled={disabled || i === value.length - 1} className="rounded-md px-1.5 py-0.5 hover:bg-sand/40 disabled:opacity-30" aria-label="Mover a la derecha" onClick={() => move(img.fileId, 1)}>→</button>
              <button type="button" disabled={disabled} className="rounded-md px-1.5 py-0.5 hover:bg-sand/40" onClick={() => { replaceTarget.current = img.fileId; input.current?.click(); }}>Reemplazar</button>
              <button type="button" disabled={disabled} className="rounded-md px-1.5 py-0.5 text-danger hover:bg-danger/10" onClick={() => remove(img.fileId)}>Quitar</button>
            </figcaption>
          </figure>
        ))}
        {uploading.map((u) => (
          <div key={u.key} className="flex aspect-[4/3] flex-col justify-center gap-2 rounded-xl border border-dashed border-sand bg-ivory p-3 text-xs">
            <span className="truncate font-medium text-charcoal">{u.name}</span>
            {u.error ? (
              <>
                <span className="text-danger">{u.error}</span>
                <span className="flex gap-2">
                  <button type="button" className="rounded-md bg-coffee px-2 py-1 text-ivory" onClick={() => void start(u)}>Reintentar</button>
                  <button type="button" className="rounded-md px-2 py-1 hover:bg-sand/40" onClick={() => setUploading((l) => l.filter((x) => x.key !== u.key))}>Descartar</button>
                </span>
              </>
            ) : (
              <>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-sand/50" role="progressbar" aria-valuenow={u.progress} aria-valuemin={0} aria-valuemax={100}>
                  <div className="h-full bg-coffee transition-all" style={{ width: `${u.progress}%` }} />
                </div>
                <span className="text-stone">{u.progress < 100 ? `Subiendo… ${u.progress}%` : "Procesando…"}</span>
              </>
            )}
          </div>
        ))}
      </div>
      {!disabled && (
        <button type="button" onClick={() => { replaceTarget.current = null; input.current?.click(); }}
          onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files); }}
          className="flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-sand bg-white px-4 py-5 text-sm text-stone transition hover:border-taupe hover:bg-ivory">
          <Upload className="h-5 w-5" />
          <span className="font-medium text-charcoal">Agregar fotografías</span>
          <span className="text-xs">JPG, JPEG, PNG o WebP · se optimizan antes de subir · también puedes arrastrarlas aquí</span>
        </button>
      )}
    </div>
  );
}
