import { NextRequest, NextResponse } from "next/server";
import { apiBase, clearSessionCookies, COOKIE_REFRESH, forwardHeaders, problem, sameOrigin } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return problem(403, "Solicitud no permitida.", "BAD_ORIGIN");
  const rt = req.cookies.get(COOKIE_REFRESH)?.value;
  if (rt) {
    await fetch(`${apiBase()}/api/v1/auth/logout`, {
      method: "POST",
      headers: forwardHeaders(req, { "Content-Type": "application/json" }),
      body: JSON.stringify({ refreshToken: rt }),
      cache: "no-store",
    }).catch(() => undefined);
  }
  const res = new NextResponse(null, { status: 204 });
  clearSessionCookies(res);
  return res;
}
