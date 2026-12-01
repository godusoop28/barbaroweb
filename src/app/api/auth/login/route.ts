import { NextRequest, NextResponse } from "next/server";
import { apiBase, forwardHeaders, problem, sameOrigin, setSessionCookies, type TokenResponse } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return problem(403, "Solicitud no permitida.", "BAD_ORIGIN");
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return problem(400, "La solicitud no tiene el formato esperado.", "BAD_REQUEST");
  }
  let res: Response;
  try {
    res = await fetch(`${apiBase()}/api/v1/auth/login`, {
      method: "POST",
      headers: forwardHeaders(req, { "Content-Type": "application/json" }),
      body: JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    return problem(503, "No fue posible conectar con el servidor. Intenta de nuevo en unos momentos.", "API_UNAVAILABLE");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return NextResponse.json(data, { status: res.status });
  const tokens = data as TokenResponse;
  const out = NextResponse.json({ user: tokens.user });
  setSessionCookies(out, tokens);
  return out;
}
