"use client";

/**
 * Cliente HTTP del navegador. Todas las llamadas van al mismo origen (/api/proxy → Spring Boot).
 * - Envía el token CSRF de doble envío en métodos que modifican información.
 * - Ante 401 intenta renovar la sesión una vez; si falla, redirige a /sesion-expirada.
 * - Convierte los errores Problem Details en ApiError con mensaje comprensible.
 */
export type FieldError = { field: string; message: string };

export class ApiError extends Error {
  status: number;
  code?: string;
  fieldErrors: FieldError[];
  constructor(status: number, message: string, code?: string, fieldErrors: FieldError[] = []) {
    super(message);
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

function csrf(): string {
  const m = document.cookie.match(/(?:^|;\s*)bar_csrf=([^;]+)/);
  return m ? decodeURIComponent(m[1]) : "";
}

let refreshing: Promise<boolean> | null = null;

async function refreshSession(): Promise<boolean> {
  if (!refreshing) {
    refreshing = (async () => {
      for (let attempt = 0; attempt < 2; attempt++) {
        const r = await fetch("/api/auth/refresh", { method: "POST", credentials: "same-origin" }).catch(() => null);
        if (r?.ok) return true;
        if (r?.status === 409) {
          await new Promise((res) => setTimeout(res, 500));
          return true; // otra pestaña ya renovó; las cookies nuevas ya están en el navegador
        }
        if (!r || r.status >= 500) return false;
        break;
      }
      return false;
    })().finally(() => {
      setTimeout(() => (refreshing = null), 0);
    });
  }
  return refreshing;
}

function sessionExpired() {
  if (typeof window !== "undefined" && !window.location.pathname.startsWith("/sesion-expirada")) {
    window.location.assign(`/sesion-expirada?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
  }
}

export type RequestOptions = {
  method?: string;
  body?: unknown;
  query?: Record<string, string | number | boolean | null | undefined | (string | number)[]>;
  headers?: Record<string, string>;
  raw?: boolean;
  signal?: AbortSignal;
};

export function buildQuery(query?: RequestOptions["query"]): string {
  if (!query) return "";
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v === undefined || v === null || v === "") continue;
    if (Array.isArray(v)) v.forEach((x) => p.append(k, String(x)));
    else p.append(k, String(v));
  }
  const s = p.toString();
  return s ? `?${s}` : "";
}

async function parseError(res: Response): Promise<ApiError> {
  let data: { detail?: string; code?: string; errors?: FieldError[] } = {};
  try {
    data = await res.json();
  } catch {
    /* sin cuerpo */
  }
  const fallback =
    res.status === 403 ? "No tienes permiso para realizar esta acción." :
    res.status === 404 ? "No se encontró la información solicitada." :
    res.status === 409 ? "La información cambió o entra en conflicto con otro registro." :
    res.status >= 500 ? "Ocurrió un problema en el servidor. Intenta de nuevo." : "No se pudo completar la operación.";
  return new ApiError(res.status, data.detail || fallback, data.code, data.errors ?? []);
}

export async function api<T = unknown>(path: string, opts: RequestOptions = {}, retried = false): Promise<T> {
  const method = (opts.method ?? "GET").toUpperCase();
  const headers: Record<string, string> = { Accept: "application/json", ...opts.headers };
  let body: BodyInit | undefined;
  if (opts.body instanceof FormData) body = opts.body;
  else if (opts.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(opts.body);
  }
  if (method !== "GET") headers["X-CSRF-Token"] = csrf();
  let res: Response;
  try {
    res = await fetch(`/api/proxy${path}${buildQuery(opts.query)}`, { method, headers, body, credentials: "same-origin", signal: opts.signal, cache: "no-store" });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ApiError(0, "No hay conexión con el servidor. Revisa tu conexión a Internet e intenta de nuevo.", "NETWORK");
  }
  if (res.status === 401 && !retried) {
    if (await refreshSession()) return api<T>(path, opts, true);
    sessionExpired();
    throw new ApiError(401, "Tu sesión expiró. Inicia sesión de nuevo.", "SESSION_EXPIRED");
  }
  if (res.status === 401) {
    sessionExpired();
    throw new ApiError(401, "Tu sesión expiró. Inicia sesión de nuevo.", "SESSION_EXPIRED");
  }
  if (!res.ok) throw await parseError(res);
  if (opts.raw) return res as unknown as T;
  if (res.status === 204) return undefined as T;
  const ct = res.headers.get("content-type") ?? "";
  return (ct.includes("json") ? await res.json() : await res.text()) as T;
}

/** Descarga un archivo (PDF, Excel, comprobante) respetando la sesión. */
export async function download(path: string, fallbackName: string, query?: RequestOptions["query"]) {
  const res = await api<Response>(path, { raw: true, query });
  const blob = await res.blob();
  const cd = res.headers.get("content-disposition") ?? "";
  const m = cd.match(/filename\*=UTF-8''([^;]+)|filename="?([^";]+)"?/i);
  const name = m ? decodeURIComponent(m[1] ?? m[2]) : fallbackName;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** URL de imagen utilizable en <img>: pública (Cloudinary) o servida por la API mediante el proxy. */
export function fileUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  return url.startsWith("/") ? `/api/proxy${url}` : url;
}

export async function authPost<T = unknown>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api/auth/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf() },
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: "same-origin",
  }).catch(() => null);
  if (!res) throw new ApiError(0, "No hay conexión con el servidor.", "NETWORK");
  if (!res.ok) throw await parseError(res);
  if (res.status === 204 || res.status === 202) return undefined as T;
  return (await res.json()) as T;
}

export function newIdempotencyKey(): string {
  return crypto.randomUUID();
}
