import { NextRequest, NextResponse } from "next/server";
import { apiBase, forwardHeaders, problem, sameOrigin, setSessionCookies, type TokenResponse } from "@/lib/server/session";

export const dynamic = "force-dynamic";

/**
 * ACCESO DIRECTO TEMPORAL (sin escribir usuario y contraseña).
 * Se activa sólo si existen QUICK_ACCESS_EMAIL y QUICK_ACCESS_PASSWORD (variables privadas del servidor).
 * Las credenciales nunca llegan al navegador; la API sigue autenticando y autorizando normalmente.
 * Para desactivarlo basta con eliminar esas variables. Mientras esté activo, cualquiera con la URL
 * entra con los permisos de ese usuario.
 */
function credentials() {
  const email = process.env.QUICK_ACCESS_EMAIL;
  const password = process.env.QUICK_ACCESS_PASSWORD;
  return email && password ? { email, password } : null;
}

/** Habilitado por variables en Vercel o por QUICK_ACCESS_ENABLED=true en la API. */
export async function GET() {
  let enabled = credentials() !== null;
  if (!enabled) {
    try {
      const r = await fetch(`${apiBase()}/api/v1/auth/quick-access`, { cache: "no-store", signal: AbortSignal.timeout(60_000) });
      enabled = r.ok && !!((await r.json()) as { enabled?: boolean }).enabled;
    } catch {
      enabled = false;
    }
  }
  return NextResponse.json({ enabled }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return problem(403, "Solicitud no permitida.", "BAD_ORIGIN");
  const creds = credentials();
  let res: Response;
  try {
    res = creds
      ? await fetch(`${apiBase()}/api/v1/auth/login`, {
          method: "POST",
          headers: forwardHeaders(req, { "Content-Type": "application/json" }),
          body: JSON.stringify(creds),
          cache: "no-store",
        })
      : await fetch(`${apiBase()}/api/v1/auth/quick-access`, {
          method: "POST",
          headers: forwardHeaders(req, {}),
          cache: "no-store",
        });
  } catch {
    return problem(503, "No fue posible conectar con el servidor. Si estuvo inactivo, espera un minuto e intenta de nuevo.", "API_UNAVAILABLE");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return NextResponse.json(data, { status: res.status });
  const out = NextResponse.json({ user: (data as TokenResponse).user });
  setSessionCookies(out, data as TokenResponse);
  return out;
}
