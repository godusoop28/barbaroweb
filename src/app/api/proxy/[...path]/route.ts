import { NextRequest, NextResponse } from "next/server";
import { apiBase, COOKIE_ACCESS, forwardHeaders, problem, sameOrigin, validCsrf } from "@/lib/server/session";

export const dynamic = "force-dynamic";

/**
 * Intermediario controlado hacia la API Spring Boot.
 * - Sólo reenvía a API_BASE_URL + /api/v1/{recurso permitido}; nunca a URLs arbitrarias.
 * - Añade el token de acceso desde la cookie HttpOnly.
 * - En métodos que modifican información exige mismo origen + token CSRF de doble envío.
 * - Respuestas con Cache-Control: no-store (datos privados).
 */
const ALLOWED_ROOTS = new Set([
  "auth", "users", "roles", "permissions", "categories", "products", "material-types", "material-grades", "materials",
  "attributes", "attribute-options", "pricing", "customers", "suppliers", "quotations", "orders", "payments", "dashboard",
  "imports", "settings", "files", "audit",
]);
const SEGMENT = /^[A-Za-z0-9._-]{1,80}$/;
const MAX_BODY = 12 * 1024 * 1024;
const PASS_HEADERS = ["content-type", "content-disposition", "content-length"];

type Ctx = { params: Promise<{ path: string[] }> };

async function handle(req: NextRequest, ctx: Ctx) {
  const { path } = await ctx.params;
  if (!path?.length || !ALLOWED_ROOTS.has(path[0]) || path.some((s) => !SEGMENT.test(s) || s === "." || s === "..")) {
    return problem(404, "Recurso no encontrado.", "NOT_FOUND");
  }
  if (path[0] === "auth" && !(path[1] === "me" && path.length === 2)) {
    return problem(404, "Recurso no encontrado.", "NOT_FOUND"); // el resto de /auth se maneja en /api/auth/*
  }
  const mutating = !["GET", "HEAD"].includes(req.method);
  if (mutating && (!sameOrigin(req) || !validCsrf(req))) {
    return problem(403, "La solicitud no pudo verificarse. Recarga la página e intenta de nuevo.", "CSRF");
  }
  const token = req.cookies.get(COOKIE_ACCESS)?.value;
  if (!token) return problem(401, "Tu sesión expiró. Inicia sesión de nuevo.", "SESSION_EXPIRED");

  const target = new URL(`${apiBase()}/api/v1/${path.map(encodeURIComponent).join("/")}`);
  req.nextUrl.searchParams.forEach((v, k) => target.searchParams.append(k, v));

  const headers = forwardHeaders(req, { Authorization: `Bearer ${token}`, Accept: req.headers.get("accept") ?? "application/json" });
  const ct = req.headers.get("content-type");
  if (ct) headers.set("Content-Type", ct);
  const idem = req.headers.get("idempotency-key");
  if (idem && /^[A-Za-z0-9-]{8,64}$/.test(idem)) headers.set("Idempotency-Key", idem);

  let body: ArrayBuffer | undefined;
  if (mutating) {
    const len = Number(req.headers.get("content-length") ?? "0");
    if (len > MAX_BODY) return problem(413, "El archivo es demasiado grande.", "FILE_TOO_LARGE");
    body = await req.arrayBuffer();
    if (body.byteLength > MAX_BODY) return problem(413, "El archivo es demasiado grande.", "FILE_TOO_LARGE");
  }

  let res: Response;
  try {
    res = await fetch(target, { method: req.method, headers, body: body && body.byteLength > 0 ? body : undefined, cache: "no-store", redirect: "manual" });
  } catch {
    return problem(503, "No fue posible conectar con el servidor. Revisa tu conexión e intenta de nuevo.", "API_UNAVAILABLE");
  }
  const out = new NextResponse(res.status === 204 ? null : res.body, { status: res.status });
  for (const h of PASS_HEADERS) {
    const v = res.headers.get(h);
    if (v) out.headers.set(h, v);
  }
  out.headers.set("Cache-Control", "no-store");
  out.headers.set("X-Content-Type-Options", "nosniff");
  return out;
}

export const GET = handle;
export const POST = handle;
export const PATCH = handle;
export const PUT = handle;
export const DELETE = handle;
