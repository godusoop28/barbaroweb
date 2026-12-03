"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronRight, KeyRound, LogOut, Menu as MenuIcon, PanelLeftClose, PanelLeftOpen, Search, UserRound, X } from "lucide-react";
import { NAVIGATION, SEGMENT_LABELS } from "@/config/navigation";
import { useSession } from "@/providers/session";
import { Menu } from "@/components/ui/overlay";
import { cn } from "@/lib/utils";

function Brand({ compact }: { compact?: boolean }) {
  return (
    <Link href="/dashboard" className="block px-2 py-1" aria-label="Barbaro Interiorismo — inicio">
      {compact ? <span className="font-serif text-2xl text-coffee">B</span> : (
        <>
          <span className="block font-serif text-[26px] leading-none tracking-wide text-coffee">BARBARO</span>
          <span className="mt-1 block text-[9px] font-medium uppercase tracking-[0.42em] text-stone">Interiorismo</span>
        </>
      )}
    </Link>
  );
}

export function AppSidebar({ collapsed, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const { can } = useSession();
  return (
    <nav className="flex h-full flex-col" aria-label="Navegación principal">
      <div className={cn("flex h-16 items-center border-b border-line", collapsed ? "justify-center" : "px-4")}><Brand compact={collapsed} /></div>
      <div className="flex-1 overflow-y-auto px-3 py-4">
        {NAVIGATION.map((section) => {
          const items = section.items.filter((i) => can(...i.any));
          if (!items.length) return null;
          return (
            <div key={section.title} className="mb-5">
              {!collapsed && <p className="eyebrow mb-1.5 px-3 text-[10px]">{section.title}</p>}
              <ul className="space-y-0.5">
                {items.map((item) => {
                  const active = pathname === item.href || pathname.startsWith(item.href + "/");
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Link href={item.href} onClick={onNavigate} title={collapsed ? item.label : undefined} aria-current={active ? "page" : undefined}
                        className={cn("flex items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] transition-colors",
                          active ? "bg-coffee text-warm" : "text-charcoal/80 hover:bg-sand/40 hover:text-charcoal", collapsed && "justify-center px-0")}>
                        <Icon className="h-[17px] w-[17px] shrink-0" strokeWidth={1.7} aria-hidden />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
    </nav>
  );
}

function Breadcrumbs() {
  const pathname = usePathname();
  const parts = pathname.split("/").filter(Boolean);
  return (
    <nav aria-label="Ruta" className="hidden min-w-0 items-center gap-1.5 text-[13px] text-stone md:flex">
      {parts.map((p, i) => {
        const href = "/" + parts.slice(0, i + 1).join("/");
        const label = SEGMENT_LABELS[p] ?? (/^\d+$/.test(p) ? "Detalle" : p);
        const last = i === parts.length - 1;
        return (
          <React.Fragment key={href}>
            {i > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden />}
            {last ? <span className="truncate text-charcoal" aria-current="page">{label}</span> : <Link href={href} className="truncate hover:text-charcoal">{label}</Link>}
          </React.Fragment>
        );
      })}
    </nav>
  );
}

function HeaderSearch() {
  const router = useRouter();
  const { can } = useSession();
  const [q, setQ] = React.useState("");
  if (!can("PRODUCTS_VIEW")) return null;
  return (
    <form role="search" className="relative w-full max-w-xs" onSubmit={(e) => { e.preventDefault(); if (q.trim()) router.push(`/productos?q=${encodeURIComponent(q.trim())}`); }}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone" aria-hidden />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar mueble por nombre o código" aria-label="Buscar mueble por nombre o código"
        className="h-9 w-full rounded-full border border-line bg-white pl-9 pr-3 text-sm outline-none focus:border-taupe" />
    </form>
  );
}

export function AppHeader({ onToggle, collapsed, onOpenMobile }: { onToggle: () => void; collapsed: boolean; onOpenMobile: () => void }) {
  const { me, logout } = useSession();
  const router = useRouter();
  const initials = (me?.fullName ?? "?").split(" ").map((s) => s[0]).slice(0, 2).join("").toUpperCase();
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-warm/90 px-4 backdrop-blur md:px-6">
      <button className="rounded-md p-2 text-stone hover:bg-sand/40 lg:hidden" onClick={onOpenMobile} aria-label="Abrir menú"><MenuIcon className="h-5 w-5" /></button>
      <button className="hidden rounded-md p-2 text-stone hover:bg-sand/40 lg:block" onClick={onToggle} aria-label={collapsed ? "Expandir menú" : "Contraer menú"}>
        {collapsed ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
      </button>
      <Breadcrumbs />
      <div className="ml-auto flex flex-1 items-center justify-end gap-3">
        <HeaderSearch />
        <Menu trigger={
          <button className="flex items-center gap-2 rounded-full border border-line bg-white py-1 pl-1 pr-3 text-sm hover:bg-ivory" aria-label="Menú de perfil">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-coffee text-[11px] font-semibold text-warm">{initials}</span>
            <span className="hidden max-w-[140px] truncate sm:inline">{me?.fullName ?? ""}</span>
          </button>
        } items={[
          { label: "Mi perfil", icon: <UserRound className="h-4 w-4" />, onSelect: () => router.push("/perfil") },
          { label: "Cambiar contraseña", icon: <KeyRound className="h-4 w-4" />, onSelect: () => router.push("/perfil#contrasena") },
          "separator",
          { label: "Cerrar sesión", icon: <LogOut className="h-4 w-4" />, onSelect: () => void logout(), danger: true },
        ]} />
      </div>
    </header>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobile, setMobile] = React.useState(false);
  const pathname = usePathname();
  React.useEffect(() => { setCollapsed(localStorage.getItem("bar.sidebar") === "1"); }, []); // preferencia visual, no datos sensibles
  React.useEffect(() => setMobile(false), [pathname]);
  const toggle = () => setCollapsed((c) => { localStorage.setItem("bar.sidebar", c ? "0" : "1"); return !c; });
  return (
    <div className="flex min-h-screen">
      <aside className={cn("sticky top-0 hidden h-screen shrink-0 border-r border-line bg-warm transition-[width] duration-200 lg:block", collapsed ? "w-[72px]" : "w-64")}>
        <AppSidebar collapsed={collapsed} />
      </aside>
      {mobile && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menú">
          <div className="absolute inset-0 bg-charcoal/40" onClick={() => setMobile(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 border-r border-line bg-warm shadow-2xl">
            <button className="absolute right-3 top-4 rounded p-1 text-stone" onClick={() => setMobile(false)} aria-label="Cerrar menú"><X className="h-5 w-5" /></button>
            <AppSidebar onNavigate={() => setMobile(false)} />
          </aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader onToggle={toggle} collapsed={collapsed} onOpenMobile={() => setMobile(true)} />
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  );
}

export function PageHeader({ title, description, actions, eyebrow }: { title: string; description?: string; actions?: React.ReactNode; eyebrow?: string }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
        <h1 className="font-serif text-[34px] leading-tight text-coffee">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-stone">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
