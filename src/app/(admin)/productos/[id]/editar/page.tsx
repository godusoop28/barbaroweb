"use client";

import { use } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { ProductDetail } from "@/types/api";
import { PageHeader } from "@/components/layout/app-shell";
import { ProductForm } from "@/components/catalog/product-form";
import { ErrorState, LoadingSkeleton } from "@/components/ui/feedback";
import { PermissionGuard } from "@/providers/session";
import { AccessDenied } from "@/components/layout/access-denied";

export default function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const q = useQuery({ queryKey: ["product", Number(id)], queryFn: () => api<ProductDetail>(`/products/${id}`) });
  return (
    <PermissionGuard any={["PRODUCTS_UPDATE"]} fallback={<AccessDenied />}>
      {q.error ? <ErrorState message={(q.error as Error).message} onRetry={() => q.refetch()} /> : !q.data ? <LoadingSkeleton /> : (
        <>
          <PageHeader eyebrow={q.data.categoryName} title={`Editar ${q.data.baseCode}`} />
          <ProductForm product={q.data} />
        </>
      )}
    </PermissionGuard>
  );
}
