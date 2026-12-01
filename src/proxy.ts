import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Verificación optimista de sesión para las páginas administrativas.
 * La autorización real la realiza siempre la API Spring Boot en cada operación.
 */
const PUBLIC = ["/login", "/recuperar-contrasena", "/restablecer-contrasena", "/sesion-expirada"];

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const hasSession = req.cookies.get("bar_s")?.value === "1";
  const isPublic = PUBLIC.some((p) => pathname === p || pathname.startsWith(p + "/"));
  if (!hasSession && !isPublic) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = pathname && pathname !== "/" ? `?next=${encodeURIComponent(pathname)}` : "";
    return NextResponse.redirect(url);
  }
  if (hasSession && pathname === "/login") {
    return NextResponse.redirect(new URL("/dashboard", req.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|robots.txt).*)"],
};
