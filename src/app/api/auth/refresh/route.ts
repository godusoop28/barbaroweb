import { NextRequest, NextResponse } from "next/server";
import { clearSessionCookies, problem, refreshTokens, sameOrigin, setSessionCookies } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return problem(403, "Solicitud no permitida.", "BAD_ORIGIN");
  const r = await refreshTokens(req);
  if (r.ok) {
    const res = NextResponse.json({ user: r.tokens.user });
    setSessionCookies(res, r.tokens);
    return res;
  }
  if (r.status === 409) return problem(409, "La sesión se está actualizando. Reintenta.", "REFRESH_RACE");
  if (r.status === 503) return problem(503, "No fue posible conectar con el servidor.", "API_UNAVAILABLE");
  const res = problem(401, "Tu sesión expiró. Inicia sesión de nuevo.", "SESSION_EXPIRED");
  clearSessionCookies(res);
  return res;
}
