import * as React from "react";

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <div className="relative hidden overflow-hidden bg-coffee lg:block">
        <div className="absolute inset-0 opacity-[0.12]" style={{ backgroundImage: "radial-gradient(circle at 20% 30%, #D9CDBE 0, transparent 40%), radial-gradient(circle at 80% 70%, #9B846D 0, transparent 45%)" }} />
        <div className="relative flex h-full flex-col justify-between p-14 text-warm">
          <div>
            <img src="/brand/barbaro-logo.svg" alt="BARBARO" className="h-10 w-auto brightness-0 invert" />
            <p className="mt-2 text-[11px] uppercase tracking-[0.5em] text-sand">Interiorismo</p>
          </div>
          <div className="max-w-md">
            <p className="font-serif text-3xl leading-snug text-warm/95">Diseño, fabricación y cotización en un solo lugar.</p>
            <p className="mt-4 text-sm leading-relaxed text-sand/90">Catálogo, materiales, precios, cotizaciones y pagos compartidos por todo el equipo.</p>
          </div>
          <p className="text-xs text-sand/70">Sistema administrativo interno</p>
        </div>
      </div>
      <div className="flex items-center justify-center bg-warm px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <img src="/brand/barbaro-logo.svg" alt="BARBARO" className="h-8 w-auto" />
            <p className="text-[10px] uppercase tracking-[0.45em] text-stone">Interiorismo</p>
          </div>
          <h1 className="font-serif text-3xl text-coffee">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-stone">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </div>
  );
}
