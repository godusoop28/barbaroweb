"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Attribute, Category, Commercial, Company, MaterialType, Page, Supplier, Unit, Material, Customer } from "@/types/api";

/** Consultas de catálogos de apoyo compartidas entre pantallas (con caché). */
export const useCategories = (active?: boolean) =>
  useQuery({ queryKey: ["categories", { active }], queryFn: () => api<Category[]>("/categories", { query: { active } }) });

export const useAttributes = () => useQuery({ queryKey: ["attributes"], queryFn: () => api<Attribute[]>("/attributes") });

export const useMaterialTypes = () => useQuery({ queryKey: ["material-types"], queryFn: () => api<MaterialType[]>("/material-types") });

export const useUnits = () => useQuery({ queryKey: ["units"], queryFn: () => api<Unit[]>("/settings/units"), staleTime: 300_000 });

export const useAllMaterials = (enabled = true) =>
  useQuery({ queryKey: ["materials", "all"], enabled, queryFn: () => api<Page<Material>>("/materials", { query: { size: 100, active: true } }).then((p) => p.content) });

export const useAllSuppliers = (enabled = true) =>
  useQuery({ queryKey: ["suppliers", "all"], enabled, queryFn: () => api<Page<Supplier>>("/suppliers", { query: { size: 100, active: true } }).then((p) => p.content) });

export const useCommercial = () => useQuery({ queryKey: ["settings", "commercial"], queryFn: () => api<Commercial>("/settings/commercial") });

export const useCompany = () => useQuery({ queryKey: ["settings", "company"], queryFn: () => api<Company>("/settings/company") });

export const useCustomerSearch = (q: string) =>
  useQuery({ queryKey: ["customers", "search", q], queryFn: () => api<Page<Customer>>("/customers", { query: { q, size: 8, active: true } }).then((p) => p.content) });
