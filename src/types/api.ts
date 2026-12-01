/**
 * Tipos de dominio usados por la interfaz. Reflejan los DTO de la API (ver src/types/openapi.ts,
 * generado con `npm run gen:api` desde /v3/api-docs). Los campos marcados como opcionales se omiten
 * cuando el usuario no tiene permiso (p. ej. costos).
 */
export type Page<T> = { content: T[]; page: number; size: number; totalElements: number; totalPages: number };

export type FileDto = { id: number; url: string; originalName: string; contentType: string; sizeBytes: number; width?: number; height?: number; purpose: string };

export type Me = { id: number; email: string; fullName: string; phone?: string; roles: string[]; permissions: string[]; mustChangePassword: boolean };

// ---------------- usuarios
export type RoleRef = { id: number; name: string };
export type User = { id: number; email: string; fullName: string; phone?: string; active: boolean; roles: RoleRef[]; lastLoginAt?: string; locked: boolean; mustChangePassword: boolean; createdAt: string; version: number };
export type Role = { id: number; name: string; description?: string; systemRole: boolean; permissions: string[]; userCount: number; version: number };
export type Permission = { code: string; name: string; module: string; description?: string };

// ---------------- catálogo
export type Category = { id: number; name: string; code: string; description?: string; image?: FileDto; sortOrder: number; active: boolean; productCount: number; createdAt: string; updatedAt: string; version: number };
export type Grade = { id: number; materialTypeId: number; name: string; code: string; description?: string; sortOrder: number; active: boolean; version: number };
export type MaterialType = { id: number; name: string; code: string; defaultUnit?: string; description?: string; sortOrder: number; active: boolean; materialCount: number; grades: Grade[]; version: number };
export type Material = { id: number; code: string; name: string; materialTypeId: number; materialTypeName?: string; gradeId?: number; gradeName?: string; description?: string; image?: FileDto; colorHex?: string; unitCode: string; unitPrice?: number; currency: string; supplierId?: number; supplierName?: string; active: boolean; notes?: string; updatedAt: string; version: number };
export type Unit = { code: string; name: string; symbol: string; active: boolean };
export type AttributeOption = { id: number; attributeId: number; code: string; name: string; materialId?: number; materialName?: string; materialGradeId?: number; materialGradeName?: string; colorHex?: string; image?: FileDto; sortOrder: number; active: boolean; version: number };
export type Attribute = { id: number; name: string; code: string; description?: string; materialTypeId?: number; materialTypeName?: string; affectsPrice: boolean; active: boolean; sortOrder: number; options: AttributeOption[]; version: number };

export type ProductListItem = { id: number; baseCode: string; name: string; categoryId: number; categoryName: string; active: boolean; mainImage?: FileDto; pricingMode: "COST_PLUS" | "FIXED_PRICE"; fixedPrice?: number; sizesCount: number; manufacturingDays?: number; updatedAt: string };
export type ProductImage = { id: number; file: FileDto; main: boolean; sortOrder: number; caption?: string };
export type ProductSize = { id: number; code: string; name: string; baseCost?: number; fixedPrice?: number; length?: number; width?: number; height?: number; depth?: number; diameter?: number; sortOrder: number; active: boolean; dimensionsText?: string };
export type ProductComponent = { id: number; componentType: string; name: string; cost: number };
export type AllowedOption = { optionId: number; code: string; name: string; active: boolean; optionActive: boolean; colorHex?: string; image?: FileDto; materialName?: string; gradeName?: string };
export type ProductAttribute = { id: number; attributeId: number; attributeName: string; attributeCode: string; required: boolean; defaultOptionId?: number; sortOrder: number; affectsPrice: boolean; attributeActive: boolean; options: AllowedOption[] };
export type Consumption = { id: number; sizeId?: number; sizeName?: string; attributeId: number; attributeName: string; quantity: number; unitCode: string; includedInBase: boolean; standardOptionId?: number; standardOptionName?: string; notes?: string };
export type Constraint = { id: number; optionAId: number; optionAName: string; optionBId?: number; optionBName?: string; sizeId?: number; sizeName?: string; reason: string };
export type SupplierLink = { supplierId: number; supplierName: string; cost?: number; leadTimeDays?: number; notes?: string };
export type ProductDetail = {
  id: number; baseCode: string; name: string; categoryId: number; categoryName: string; categoryCode: string; description?: string; commercialDescription?: string;
  active: boolean; manufacturingDays?: number; internalNotes?: string; dimensionUnit: string; length?: number; width?: number; height?: number; depth?: number; diameter?: number;
  specialDimensions?: string; dimensionsText?: string; pricingMode: "COST_PLUS" | "FIXED_PRICE"; fixedPrice?: number; baseCost?: number; markupStrategy?: string; markupPercent?: number;
  packagingCost?: number; packagingMode: string; freightCost?: number; freightMode: string; specialCost?: number; specialCostNotes?: string;
  images: ProductImage[]; sizes: ProductSize[]; components: ProductComponent[]; attributes: ProductAttribute[]; consumptions: Consumption[]; constraints: Constraint[];
  suppliers: SupplierLink[]; setupWarnings: string[]; costsVisible: boolean; createdAt: string; updatedAt: string; createdByName?: string; updatedByName?: string; version: number;
};
export type ConfiguratorData = { productId: number; baseCode: string; name: string; categoryName?: string; description?: string; commercialDescription?: string; dimensionsText?: string; images: ProductImage[]; sizes: ProductSize[]; attributes: ProductAttribute[]; constraints: Constraint[]; active: boolean };
export type Variant = { id: number; configCode: string; sizeId?: number; sizeName?: string; options: string[]; createdAt: string };
export type LookupResult = { productId: number; baseCode: string; name: string; sizeId?: number; selections: { attributeId: number; optionId: number }[]; exact: boolean; matchedCode: string };

// ---------------- precios
export type Issue = { code: string; message: string; attributeId?: number };
export type Step = { kind: "COST" | "PRICE" | "INFO"; label: string; detail?: string; amount?: number };
export type CostDetail = { pricingMode: string; baseCost: number; substitutions: number; increments: number; manufacturingCost: number; packagingCost: number; packagingMode: string; freightCost: number; freightMode: string; costForPrice: number; totalCost: number; markupStrategy?: string; markupPercent?: number; estimatedProfit?: number; estimatedMarginPercent?: number };
export type Selection = { attributeId: number; optionId: number | null };
export type PricingResponse = {
  valid: boolean; errors: Issue[]; warnings: Issue[]; productId: number; productName: string; baseCode: string; configCode: string; sizeId?: number; sizeName?: string;
  selections: { attributeId: number; attributeName: string; optionId: number; optionCode: string; optionName: string }[];
  unitPrice: number; quantity: number; grossAmount: number; discountAmount: number; netAmount: number; taxRate: number; taxAmount: number; total: number;
  separateFreight: number; separatePackaging: number; steps: Step[]; cost?: CostDetail;
};
export type RuleType = "PERCENTAGE" | "FIXED_AMOUNT" | "PER_UNIT" | "PERCENT_OF_UNIT_PRICE" | "MATERIAL_SUBSTITUTION" | "REPLACE_COMPONENT" | "NO_CHANGE";
export type PricingRule = {
  id: number; name: string; description?: string; targetType: "OPTION" | "MATERIAL" | "GRADE"; optionId?: number; materialId?: number; gradeId?: number; targetName?: string; targetGroup?: string;
  productId?: number; productName?: string; sizeId?: number; sizeName?: string; ruleType: RuleType; baseType: string; componentType?: string; value: number; unitCode?: string;
  priority: number; stackable: boolean; active: boolean; summary: string; updatedAt: string; version: number;
};
export type PricingOverride = { id: number; productId: number; configCode: string; priceType: string; amount: number; reason: string; active: boolean; createdAt: string };

// ---------------- clientes y proveedores
export type Customer = { id: number; firstName: string; lastName?: string; displayName: string; tradeName?: string; legalName?: string; phone?: string; whatsapp?: string; email?: string; address?: string; city?: string; state?: string; postalCode?: string; rfc?: string; taxRegime?: string; taxNotes?: string; notes?: string; active: boolean; createdAt: string; updatedAt: string; version: number };
export type DuplicateWarning = { id: number; displayName: string; phone?: string; email?: string; reason: string };
export type Supplier = { id: number; tradeName: string; legalName?: string; contactName?: string; phone?: string; email?: string; address?: string; specialties?: string; paymentTerms?: string; leadTimeDays?: number; notes?: string; active: boolean; createdAt: string; updatedAt: string; version: number };
export type SupplierProduct = { productId: number; baseCode: string; name: string; cost?: number; leadTimeDays?: number; notes?: string };
export type SupplierMaterial = { materialId: number; code: string; name: string; typeName: string; cost?: number; notes?: string; primary: boolean };

// ---------------- cotizaciones
export type QuotationStatus = "DRAFT" | "ISSUED" | "SENT" | "ACCEPTED" | "REJECTED" | "EXPIRED" | "CONVERTED" | "CANCELLED";
export type QuotationListItem = { id: number; folio: string; revisionNumber: number; customerId: number; customerName: string; status: QuotationStatus; quoteDate: string; validUntil: string; responsibleName: string; total: number; itemsCount: number; orderId?: number; orderFolio?: string; createdAt: string };
export type QuotationItem = {
  id: number; sortOrder: number; productId: number; productName: string; categoryName: string; baseCode: string; configCode: string; imageFileId?: number; imageUrl?: string;
  description?: string; dimensionsText?: string; sizeId?: number; sizeName?: string; options: { attributeId?: number; optionId?: number; attributeName: string; optionName: string; optionCode: string }[];
  quantity: number; unitPrice: number; discountType?: "PERCENT" | "AMOUNT"; discountValue: number; discountAmount: number; grossAmount: number; netAmount: number;
  separateFreight: number; separatePackaging: number; unitCost?: number; totalCost?: number; pricingSteps?: Step[];
};
export type QuotationDetail = {
  id: number; folio: string; rootId?: number; revisionOfId?: number; revisionNumber: number; customer: { id: number; name: string; phone?: string; email?: string };
  status: QuotationStatus; quoteDate: string; validUntil: string; responsibleId: number; responsibleName: string; deliveryAddress?: string; notes?: string;
  terms: { title: string; body: string }[]; currency: string; taxRate: number; advancePercent: number; generalDiscountType?: "PERCENT" | "AMOUNT"; generalDiscountValue: number;
  freightAmount: number; packagingAmount: number; productsSubtotal: number; lineDiscountsTotal: number; generalDiscountAmount: number; taxBase: number; taxAmount: number; total: number;
  advanceRequired: number; balanceAfterAdvance: number; totalCost?: number; estimatedProfit?: number; suggestedFreight: number; suggestedPackaging: number; items: QuotationItem[];
  orderId?: number; orderFolio?: string; revisions: { id: number; folio: string; revisionNumber: number; status: QuotationStatus }[]; allowedActions: string[];
  issuedAt?: string; sentAt?: string; acceptedAt?: string; rejectedAt?: string; cancelledAt?: string; statusReason?: string; createdAt: string; updatedAt: string; version: number;
};

// ---------------- pedidos y pagos
export type OrderStatus = "PENDING_CONFIRMATION" | "CONFIRMED" | "IN_PRODUCTION" | "READY_FOR_DELIVERY" | "DELIVERED" | "CANCELLED";
export type FinancialStatus = "NO_PAYMENTS" | "PARTIAL_ADVANCE" | "ADVANCE_COVERED" | "PARTIAL_PAYMENT" | "PAID" | "CREDIT_BALANCE";
export type OrderListItem = { id: number; folio: string; quotationId: number; quotationFolio?: string; customerId: number; customerName: string; status: OrderStatus; financialStatus: FinancialStatus; total: number; advanceRequired: number; totalPaid?: number; balance?: number; advancePending?: number; estimatedDelivery?: string; createdAt: string };
export type OrderItem = { id: number; productId: number; productName: string; baseCode: string; configCode: string; description?: string; optionsText?: string; dimensionsText?: string; imageUrl?: string; quantity: number; unitPrice: number; netAmount: number; unitCost?: number };
export type Assignment = { id: number; supplierId: number; supplierName: string; description: string; agreedCost?: number; advanceRequired?: number; totalPaid?: number; balance?: number; advancePending?: number; estimatedDelivery?: string; conditions?: string; status: string; itemIds: number[]; version: number };
export type OrderDetail = {
  id: number; folio: string; quotationId: number; quotationFolio?: string; customerId: number; customerName: string; customerPhone?: string; customerEmail?: string;
  status: OrderStatus; financialStatus: FinancialStatus; estimatedDelivery?: string; deliveryAddress?: string; notes?: string; currency: string; subtotal: number; taxAmount: number; total: number;
  advanceRequired: number; totalPaid?: number; balance?: number; advancePending?: number; estimatedCost?: number; suppliersAgreedTotal?: number; suppliersPaidTotal?: number; suppliersBalance?: number;
  estimatedProfit?: number; items: OrderItem[]; suppliers: Assignment[]; allowedStatuses: OrderStatus[]; history: { at: string; userEmail?: string; action: string; description: string }[];
  confirmedAt?: string; deliveredAt?: string; cancelledAt?: string; cancelReason?: string; createdAt: string; version: number;
};
export type Payment = {
  id: number; folio: string; type: "CUSTOMER" | "SUPPLIER"; orderId: number; orderFolio?: string; partyId: number; partyName?: string; orderSupplierId?: number; paymentDate: string; amount: number;
  currency: string; method: string; kind: string; reference?: string; attachment?: FileDto; notes?: string; status: "VALID" | "VOIDED"; voidReason?: string; voidedByName?: string; voidedAt?: string;
  createdByName?: string; createdAt: string;
};
export type Receivable = { orderId: number; orderFolio: string; customerId: number; customerName: string; total: number; advanceRequired: number; paid: number; balance: number; advancePending: number; estimatedDelivery?: string; status: OrderStatus; financialStatus: FinancialStatus };
export type Payable = { assignmentId: number; orderId: number; orderFolio: string; supplierId: number; supplierName: string; description: string; agreedCost: number; advanceRequired: number; paid: number; balance: number; estimatedDelivery?: string; status: string };
export type FinanceSummary = { receivableTotal?: number; payableTotal?: number; collectedInPeriod?: number; paidInPeriod?: number; difference?: number };

// ---------------- dashboard
export type DashboardSummary = { from: string; to: string; activeProducts: number; categories: number; pendingQuotations: number; acceptedQuotations: number; activeOrders: number; ordersPendingAdvance: number; quotedAmount?: number; soldAmount?: number; receivableTotal?: number; payableTotal?: number; collectedInPeriod?: number; paidInPeriod?: number };
export type DashboardCharts = { months: { month: string; quotations: number; quoted?: number; sold?: number; collected?: number; paid?: number }[]; ordersByStatus: { status: string; count: number }[] };
export type Activity = { at: string; userEmail?: string; action: string; entityType: string; entityId?: string; description: string };

// ---------------- configuración, importación, auditoría
export type Company = { tradeName: string; legalName?: string; phone?: string; email?: string; address?: string; rfc?: string; taxInfo?: string; website?: string; logo?: FileDto; version: number };
export type Commercial = { currency: string; taxRate: number; markupStrategy?: string; markupPercent?: number; markupConfigured: boolean; maxDiscountPercent: number; quotationValidityDays: number; advancePercent: number; defaultManufacturingDays?: number; allowCustomerCredit: boolean; freightTaxable: boolean; timezone: string; version: number };
export type Term = { id?: number; title: string; body: string; sortOrder?: number; active: boolean };
export type DocumentTemplates = { quotationPrefix: string; quotationPadding: number; quotationNext: number; orderPrefix: string; orderPadding: number; orderNext: number; footerNote?: string; terms: Term[] };
export type ImportRow = { row: number; action: "NEW" | "UPDATE" | "SKIP" | "ERROR"; key?: string; existingId?: number; values: Record<string, string>; errors: { column?: string; message: string }[] };
export type ImportJob = { id: number; type: string; typeName: string; fileName: string; status: string; updateMode: string; totalRows: number; newRows: number; updateRows: number; errorRows: number; createdCount: number; updatedCount: number; skippedCount: number; createdAt: string; confirmedAt?: string; rows?: ImportRow[] };
export type AuditEntry = { id: number; userId?: number; userEmail?: string; action: string; entityType: string; entityId?: string; description: string; beforeData?: string; afterData?: string; createdAt: string };
