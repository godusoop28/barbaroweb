import {
  BadgeDollarSign, Boxes, ClipboardList, FileSpreadsheet, FileText, Home, Layers, Palette, Settings, ShieldCheck, Sofa, Tags, Truck, Upload, Users, UserSquare2,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon; any: string[] };
export type NavSection = { title: string; items: NavItem[] };

export const NAVIGATION: NavSection[] = [
  { title: "General", items: [{ href: "/dashboard", label: "Inicio", icon: Home, any: ["DASHBOARD_VIEW"] }] },
  {
    title: "Catálogo",
    items: [
      { href: "/productos", label: "Productos", icon: Sofa, any: ["PRODUCTS_VIEW"] },
      { href: "/categorias", label: "Categorías", icon: Tags, any: ["CATEGORIES_MANAGE"] },
      { href: "/materiales", label: "Materiales", icon: Palette, any: ["MATERIALS_MANAGE"] },
      { href: "/caracteristicas", label: "Características y variantes", icon: Layers, any: ["ATTRIBUTES_MANAGE"] },
      { href: "/reglas-de-precios", label: "Reglas de precios", icon: BadgeDollarSign, any: ["PRICING_VIEW"] },
    ],
  },
  {
    title: "Comercial",
    items: [
      { href: "/clientes", label: "Clientes", icon: UserSquare2, any: ["CUSTOMERS_MANAGE"] },
      { href: "/cotizaciones", label: "Cotizaciones", icon: FileText, any: ["QUOTATIONS_VIEW"] },
      { href: "/pedidos", label: "Pedidos", icon: ClipboardList, any: ["ORDERS_VIEW"] },
    ],
  },
  {
    title: "Administración",
    items: [
      { href: "/proveedores", label: "Proveedores", icon: Truck, any: ["SUPPLIERS_MANAGE", "SUPPLIER_PAYMENTS_VIEW"] },
      { href: "/pagos", label: "Anticipos y pagos", icon: Boxes, any: ["CUSTOMER_PAYMENTS_VIEW", "SUPPLIER_PAYMENTS_VIEW"] },
    ],
  },
  {
    title: "Configuración",
    items: [
      { href: "/usuarios", label: "Usuarios", icon: Users, any: ["USERS_VIEW"] },
      { href: "/roles", label: "Roles y permisos", icon: ShieldCheck, any: ["ROLES_MANAGE"] },
      { href: "/configuracion", label: "Configuración general", icon: Settings, any: ["SETTINGS_MANAGE"] },
      { href: "/importaciones", label: "Importación de datos", icon: Upload, any: ["IMPORTS_MANAGE"] },
      { href: "/bitacora", label: "Bitácora", icon: FileSpreadsheet, any: ["AUDIT_VIEW"] },
    ],
  },
];

/** Etiquetas para migas de pan. */
export const SEGMENT_LABELS: Record<string, string> = {
  dashboard: "Inicio", productos: "Productos", nuevo: "Nuevo", editar: "Editar", categorias: "Categorías", materiales: "Materiales",
  caracteristicas: "Características y variantes", "reglas-de-precios": "Reglas de precios", clientes: "Clientes", proveedores: "Proveedores",
  cotizaciones: "Cotizaciones", nueva: "Nueva", pedidos: "Pedidos", pagos: "Anticipos y pagos", usuarios: "Usuarios", roles: "Roles y permisos",
  configuracion: "Configuración general", importaciones: "Importación de datos", perfil: "Mi perfil", bitacora: "Bitácora", "acceso-denegado": "Acceso denegado",
};
