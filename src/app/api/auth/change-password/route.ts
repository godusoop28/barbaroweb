import { NextRequest, NextResponse } from "next/server";
import { apiBase, COOKIE_ACCESS, forwardHeaders, problem, sameOrigin, setSessionCookies, validCsrf, type TokenResponse } from "@/lib/server/session";

export const dynamic = "force-dynamic";

/** Cambiar contraseña invalida los tokens anteriores; la API devuelve una sesión nueva que se guarda en cookies. */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req) || !validCsrf(req)) return problem(403, "Solicitud no permitida.", "CSRF");
  const at = req.cookies.get(COOKIE_ACCESS)?.value;
  if (!at) return problem(401, "Tu sesión expiró. Inicia sesión de nuevo.", "SESSION_EXPIRED");
  const res = await fetch(`${apiBase()}/api/v1/auth/change-password`, {
    method: "POST",
    headers: forwardHeaders(req, { "Content-Type": "application/json", Authorization: `Bearer ${at}` }),
    body: await req.text(),
    cache: "no-store",
  }).catch(() => null);
  if (!res) return problem(503, "No fue posible conectar con el servidor.", "API_UNAVAILABLE");
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return NextResponse.json(data, { status: res.status });
  const out = NextResponse.json({ user: (data as TokenResponse).user });
  setSessionCookies(out, data as TokenResponse);
  return out;
}
