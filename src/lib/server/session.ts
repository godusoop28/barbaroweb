import "server-only";
import { NextRequest, NextResponse } from "next/server";

/**
 * Sesión del lado del servidor (Route Handlers de Next.js).
 * - Los tokens viven en cookies HttpOnly (nunca en localStorage ni accesibles desde JavaScript).
 * - El token de renovación sólo se envía a /api/auth (path restringido).
 * - bar_csrf: token de doble envío legible por el cliente; se exige en cabecera X-CSRF-Token en mutaciones.
 * - bar_s: indicador de sesión (sin secreto) para que proxy.ts redirija a /login sin llamar a la API.
 */
export const COOKIE_ACCESS = "bar_at";
export const COOKIE_REFRESH = "bar_rt";
export const COOKIE_CSRF = "bar_csrf";
export const COOKIE_SESSION = "bar_s";

const isProd = process.env.NODE_ENV === "production";

export function apiBase(): string {
  const raw = process.env.API_BASE_URL;
  if (!raw) throw new Error("API_BASE_URL no está configurada");
  const url = new URL(raw);
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("API_BASE_URL inválida");
  if (isProd && (url.hostname === "localhost" || url.hostname === "127.0.0.1")) {
    throw new Error("API_BASE_URL no puede apuntar a localhost en producción");
  }
  return url.origin;
}

export type TokenResponse = {
  accessToken: string;
  accessExpiresIn: number;
  refreshToken: string;
  refreshExpiresIn: number;
  user: unknown;
};

function randomToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function setSessionCookies(res: NextResponse, t: TokenResponse) {
  const base = { httpOnly: true, secure: isProd, sameSite: "lax" as const };
  res.cookies.set(COOKIE_ACCESS, t.accessToken, { ...base, path: "/", maxAge: t.accessExpiresIn });
  res.cookies.set(COOKIE_REFRESH, t.refreshToken, { ...base, sameSite: "strict", path: "/api/auth", maxAge: t.refreshExpiresIn });
  res.cookies.set(COOKIE_SESSION, "1", { ...base, path: "/", maxAge: t.refreshExpiresIn });
  res.cookies.set(COOKIE_CSRF, randomToken(), { httpOnly: false, secure: isProd, sameSite: "strict", path: "/", maxAge: t.refreshExpiresIn });
}

export function clearSessionCookies(res: NextResponse) {
  for (const [name, path] of [
    [COOKIE_ACCESS, "/"],
    [COOKIE_REFRESH, "/api/auth"],
    [COOKIE_SESSION, "/"],
    [COOKIE_CSRF, "/"],
  ] as const) {
    res.cookies.set(name, "", { path, maxAge: 0, httpOnly: name !== COOKIE_CSRF, secure: isProd, sameSite: "lax" });
  }
}

/** Valida que la solicitud provenga del mismo origen (defensa CSRF complementaria). */
export function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin) {
    // Navegadores modernos envían Origin en POST/PATCH/DELETE; sin él sólo se acepta Sec-Fetch-Site same-origin.
    return req.headers.get("sec-fetch-site") === "same-origin";
  }
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** Doble envío: cabecera X-CSRF-Token debe coincidir con la cookie bar_csrf. */
export function validCsrf(req: NextRequest): boolean {
  const cookie = req.cookies.get(COOKIE_CSRF)?.value;
  const header = req.headers.get("x-csrf-token");
  return !!cookie && !!header && cookie.length >= 32 && cookie === header;
}

export function clientIp(req: NextRequest): string | undefined {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || undefined;
}

export function forwardHeaders(req: NextRequest, extra: Record<string, string> = {}): Headers {
  const h = new Headers(extra);
  const ip = clientIp(req);
  if (ip) h.set("X-Forwarded-For", ip);
  const ua = req.headers.get("user-agent");
  if (ua) h.set("User-Agent", ua.slice(0, 300));
  return h;
}

export function problem(status: number, detail: string, code: string) {
  return NextResponse.json({ status, title: "Error", detail, code }, { status, headers: { "Cache-Control": "no-store" } });
}

/** Renueva la sesión con el token de renovación (rotación en la API). */
export async function refreshTokens(req: NextRequest): Promise<{ ok: true; tokens: TokenResponse } | { ok: false; status: number }> {
  const rt = req.cookies.get(COOKIE_REFRESH)?.value;
  if (!rt) return { ok: false, status: 401 };
  try {
    const res = await fetch(`${apiBase()}/api/v1/auth/refresh`, {
      method: "POST",
      headers: forwardHeaders(req, { "Content-Type": "application/json" }),
      body: JSON.stringify({ refreshToken: rt }),
      cache: "no-store",
    });
    if (!res.ok) return { ok: false, status: res.status };
    return { ok: true, tokens: (await res.json()) as TokenResponse };
  } catch {
    return { ok: false, status: 503 };
  }
}
