"use client";

import { PageHeader } from "@/components/layout/app-shell";
import { ProductForm } from "@/components/catalog/product-form";
import { PermissionGuard } from "@/providers/session";
import { AccessDenied } from "@/components/layout/access-denied";

export default function NewProductPage() {
  return (
    <PermissionGuard any={["PRODUCTS_CREATE"]} fallback={<AccessDenied />}>
      <PageHeader title="Nuevo producto" description="Registra el modelo base. Después podrás agregar fotografías, tamaños, características y consumos." />
      <ProductForm />
    </PermissionGuard>
  );
}
