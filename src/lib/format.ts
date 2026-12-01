const mxn = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = new Intl.NumberFormat("es-MX", { maximumFractionDigits: 4 });
const TZ = "America/Mexico_City";

export function money(v: number | string | null | undefined): string {
  if (v === null || v === undefined || v === "") return "—";
  const n = typeof v === "string" ? Number(v) : v;
  return Number.isFinite(n) ? mxn.format(n) : "—";
}

export function number(v: number | string | null | undefined): string {
  if (v === null || v === undefined || v === "") return "—";
  return num.format(Number(v));
}

export function percent(v: number | string | null | undefined): string {
  if (v === null || v === undefined || v === "") return "—";
  return `${num.format(Number(v))}%`;
}

/** Fechas de negocio (yyyy-mm-dd) sin desfase de zona horaria. */
export function date(v: string | null | undefined): string {
  if (!v) return "—";
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
    const [y, m, d] = v.split("-").map(Number);
    return new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
  }
  return new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric", timeZone: TZ }).format(new Date(v));
}

export function dateTime(v: string | null | undefined): string {
  if (!v) return "—";
  return new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: TZ }).format(new Date(v));
}

export function todayISO(): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  return parts;
}

export function monthStartISO(): string {
  return todayISO().slice(0, 8) + "01";
}

export function monthLabel(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return new Intl.DateTimeFormat("es-MX", { month: "short", year: "2-digit", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 1)));
}
