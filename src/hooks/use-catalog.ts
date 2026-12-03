"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Category, Commercial, Company, MaterialType, Page, Supplier, Unit, Material, Customer } from "@/types/api";

/** Consultas de catálogos de apoyo compartidas entre pantallas (con caché). */
export const useCategories = (active?: boolean) =>
  useQuery({ queryKey: ["categories", { active }], queryFn: () => api<Category[]>("/categories", { query: { active } }) });

export const useMaterialTypes = () => useQuery({ queryKey: ["material-types"], queryFn: () => api<MaterialType[]>("/material-types") });

export const useUnits = () => useQuery({ queryKey: ["units"], queryFn: () => api<Unit[]>("/settings/units"), staleTime: 300_000 });

export const useAllMaterials = (enabled = true) =>
  useQuery({ queryKey: ["materials", "all"], enabled, queryFn: () => fetchAll<Material>("/materials", { active: true, sort: "name,asc" }) });

export const useAllSuppliers = (enabled = true) =>
  useQuery({ queryKey: ["suppliers", "all"], enabled, queryFn: () => api<Page<Supplier>>("/suppliers", { query: { size: 100, active: true } }).then((p) => p.content) });

export const useCommercial = () => useQuery({ queryKey: ["settings", "commercial"], queryFn: () => api<Commercial>("/settings/commercial") });

export const useCompany = () => useQuery({ queryKey: ["settings", "company"], queryFn: () => api<Company>("/settings/company") });

export const useCustomerSearch = (q: string) =>
  useQuery({ queryKey: ["customers", "search", q], queryFn: () => api<Page<Customer>>("/customers", { query: { q, size: 8, active: true } }).then((p) => p.content) });

export const useActiveUnits = () => {
  const q = useUnits();
  return { ...q, data: q.data?.filter((u) => u.active) };
};

/** Recorre todas las páginas (la API limita a 100 registros por página). */
export async function fetchAll<T>(path: string, query: Record<string, string | number | boolean | undefined> = {}): Promise<T[]> {
  const out: T[] = [];
  for (let page = 0; page < 50; page++) {
    const p = await api<Page<T>>(path, { query: { ...query, page, size: 100 } });
    out.push(...p.content);
    if (page + 1 >= p.totalPages) break;
  }
  return out;
}
