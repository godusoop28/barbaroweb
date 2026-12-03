import {
  BadgeDollarSign, ClipboardList, FileSpreadsheet, FileText, Home, Palette, Settings, ShieldCheck, Sofa, Tags, Truck, Users, UserSquare2, Wallet,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon; any: string[] };
export type NavSection = { title: string; items: NavItem[] };

export const NAVIGATION: NavSection[] = [
  { title: "Inicio", items: [{ href: "/dashboard", label: "Inicio", icon: Home, any: ["DASHBOARD_VIEW"] }] },
  {
    title: "Ventas",
    items: [
      { href: "/cotizaciones", label: "Cotizaciones", icon: FileText, any: ["QUOTATIONS_VIEW"] },
      { href: "/pedidos", label: "Pedidos", icon: ClipboardList, any: ["ORDERS_VIEW"] },
      { href: "/clientes", label: "Clientes", icon: UserSquare2, any: ["CUSTOMERS_MANAGE"] },
      { href: "/pagos", label: "Pagos", icon: Wallet, any: ["CUSTOMER_PAYMENTS_VIEW", "SUPPLIER_PAYMENTS_VIEW"] },
    ],
  },
  {
    title: "Catálogo",
    items: [
      { href: "/productos", label: "Productos", icon: Sofa, any: ["PRODUCTS_VIEW"] },
      { href: "/categorias", label: "Categorías", icon: Tags, any: ["CATEGORIES_MANAGE"] },
      { href: "/materiales", label: "Materiales", icon: Palette, any: ["MATERIALS_MANAGE"] },
      { href: "/reglas-de-precios", label: "Reglas de precios", icon: BadgeDollarSign, any: ["PRICING_VIEW"] },
    ],
  },
  {
    title: "Operación",
    items: [{ href: "/proveedores", label: "Proveedores", icon: Truck, any: ["SUPPLIERS_MANAGE", "SUPPLIER_PAYMENTS_VIEW"] }],
  },
  {
    title: "Administración",
    items: [
      { href: "/usuarios", label: "Usuarios", icon: Users, any: ["USERS_VIEW"] },
      { href: "/roles", label: "Roles y permisos", icon: ShieldCheck, any: ["ROLES_MANAGE"] },
      { href: "/configuracion", label: "Configuración", icon: Settings, any: ["SETTINGS_MANAGE"] },
      { href: "/bitacora", label: "Bitácora", icon: FileSpreadsheet, any: ["AUDIT_VIEW"] },
    ],
  },
];

/** Etiquetas para migas de pan. */
export const SEGMENT_LABELS: Record<string, string> = {
  dashboard: "Inicio", productos: "Productos", nuevo: "Nuevo", editar: "Editar", categorias: "Categorías", materiales: "Materiales",
  "reglas-de-precios": "Reglas de precios", clientes: "Clientes", proveedores: "Proveedores",
  cotizaciones: "Cotizaciones", nueva: "Nueva", pedidos: "Pedidos", pagos: "Pagos", usuarios: "Usuarios", roles: "Roles y permisos",
  configuracion: "Configuración", perfil: "Mi perfil", bitacora: "Bitácora", "acceso-denegado": "Acceso denegado",
};
