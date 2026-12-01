"use client";

import * as React from "react";
import { flexRender, getCoreRowModel, useReactTable, type ColumnDef } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { EmptyState, ErrorState, LoadingSkeleton } from "./feedback";
import { Button } from "./button";

export type SortState = { field: string; dir: "asc" | "desc" } | null;

/**
 * Tabla administrativa con paginación y ordenamiento del lado del servidor.
 * Las columnas ordenables declaran meta.sortField.
 */
export function DataTable<T>({ columns, data, loading, error, onRetry, page, totalPages, totalElements, onPageChange, sort, onSortChange,
  onRowClick, empty, rowKey }: {
  columns: ColumnDef<T, unknown>[]; data?: T[]; loading?: boolean; error?: string | null; onRetry?: () => void;
  page?: number; totalPages?: number; totalElements?: number; onPageChange?: (p: number) => void;
  sort?: SortState; onSortChange?: (s: SortState) => void; onRowClick?: (row: T) => void; empty?: React.ReactNode; rowKey?: (row: T) => string | number;
}) {
  const table = useReactTable({ data: data ?? [], columns, getCoreRowModel: getCoreRowModel(), manualPagination: true, manualSorting: true });
  if (error) return <ErrorState message={error} onRetry={onRetry} />;
  if (loading && !data) return <LoadingSkeleton />;
  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-sm">
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id} className="border-b border-line">
                {hg.headers.map((h) => {
                  const meta = h.column.columnDef.meta as { sortField?: string; align?: "right" | "center"; className?: string } | undefined;
                  const sf = meta?.sortField;
                  const active = sf && sort?.field === sf;
                  return (
                    <th key={h.id} scope="col" aria-sort={active ? (sort!.dir === "asc" ? "ascending" : "descending") : undefined}
                      className={cn("px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-[0.08em] text-stone", meta?.align === "right" && "text-right", meta?.className)}>
                      {sf && onSortChange ? (
                        <button type="button" className={cn("inline-flex items-center gap-1 uppercase hover:text-charcoal", active && "text-coffee")}
                          onClick={() => onSortChange(active && sort!.dir === "asc" ? { field: sf, dir: "desc" } : active ? null : { field: sf, dir: "asc" })}>
                          {flexRender(h.column.columnDef.header, h.getContext())}
                          {active && (sort!.dir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}
                        </button>
                      ) : flexRender(h.column.columnDef.header, h.getContext())}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody className={cn(loading && "opacity-60")}>
            {table.getRowModel().rows.map((r) => (
              <tr key={rowKey ? rowKey(r.original) : r.id} onClick={onRowClick ? () => onRowClick(r.original) : undefined}
                className={cn("border-b border-line/70 last:border-0", onRowClick && "cursor-pointer hover:bg-ivory/70")}>
                {r.getVisibleCells().map((c) => {
                  const meta = c.column.columnDef.meta as { align?: "right" | "center"; className?: string } | undefined;
                  return <td key={c.id} className={cn("px-4 py-3 align-middle", meta?.align === "right" && "text-right num", meta?.className)}>{flexRender(c.column.columnDef.cell, c.getContext())}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data && data.length === 0 && (empty ?? <EmptyState title="Sin resultados" description="No hay registros que coincidan con los filtros." />)}
      {onPageChange && totalPages !== undefined && totalPages > 1 && (
        <Pagination page={page ?? 0} totalPages={totalPages} totalElements={totalElements} onPageChange={onPageChange} />
      )}
    </div>
  );
}

export function Pagination({ page, totalPages, totalElements, onPageChange }: { page: number; totalPages: number; totalElements?: number; onPageChange: (p: number) => void }) {
  return (
    <nav className="flex items-center justify-between border-t border-line px-4 py-3 text-[13px] text-stone" aria-label="Paginación">
      <span>{totalElements !== undefined ? `${totalElements} registros · ` : ""}Página {page + 1} de {totalPages}</span>
      <div className="flex gap-1">
        <Button variant="outline" size="sm" disabled={page <= 0} onClick={() => onPageChange(page - 1)} aria-label="Página anterior"><ChevronLeft className="h-4 w-4" /></Button>
        <Button variant="outline" size="sm" disabled={page >= totalPages - 1} onClick={() => onPageChange(page + 1)} aria-label="Página siguiente"><ChevronRight className="h-4 w-4" /></Button>
      </div>
    </nav>
  );
}

/** Búsqueda con espera (debounce) para no saturar la API. */
export function SearchInput({ value, onChange, placeholder = "Buscar…", className, autoFocus }: {
  value: string; onChange: (v: string) => void; placeholder?: string; className?: string; autoFocus?: boolean;
}) {
  const [local, setLocal] = React.useState(value);
  React.useEffect(() => setLocal(value), [value]);
  React.useEffect(() => {
    const t = setTimeout(() => { if (local !== value) onChange(local); }, 350);
    return () => clearTimeout(t);
  }, [local]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={cn("relative", className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone" aria-hidden />
      <input value={local} onChange={(e) => setLocal(e.target.value)} placeholder={placeholder} aria-label={placeholder} autoFocus={autoFocus}
        className="field pl-9 pr-8" type="search" />
      {local && (
        <button type="button" onClick={() => { setLocal(""); onChange(""); }} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-stone hover:bg-sand/40" aria-label="Limpiar búsqueda">
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

export function FilterBar({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col gap-3 border-b border-line px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center">{children}</div>;
}
