import { NextRequest, NextResponse } from "next/server";
import { apiBase, forwardHeaders, problem, sameOrigin } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return problem(403, "Solicitud no permitida.", "BAD_ORIGIN");
  const res = await fetch(`${apiBase()}/api/v1/auth/forgot-password`, {
    method: "POST",
    headers: forwardHeaders(req, { "Content-Type": "application/json" }),
    body: await req.text(),
    cache: "no-store",
  }).catch(() => null);
  if (!res) return problem(503, "No fue posible conectar con el servidor.", "API_UNAVAILABLE");
  if (res.status === 202) return new NextResponse(null, { status: 202 });
  return NextResponse.json(await res.json().catch(() => ({})), { status: res.status });
}
