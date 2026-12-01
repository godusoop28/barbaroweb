"use client";

import { PageHeader } from "@/components/layout/app-shell";
import { QuotationEditor } from "@/components/commercial/quotation-editor";
import { PermissionGuard } from "@/providers/session";
import { AccessDenied } from "@/components/layout/access-denied";

export default function NewQuotationPage() {
  return (
    <PermissionGuard any={["QUOTATIONS_CREATE"]} fallback={<AccessDenied />}>
      <PageHeader title="Nueva cotización" description="Selecciona el cliente, agrega productos configurados y guarda el borrador." />
      <QuotationEditor />
    </PermissionGuard>
  );
}
