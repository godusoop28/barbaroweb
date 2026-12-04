/**
 * Tipos de dominio usados por la interfaz. Reflejan los DTO de la API (segunda iteración).
 * Los campos opcionales se omiten cuando el usuario no tiene permiso (p. ej. costos).
 */
export type Page<T> = { content: T[]; page: number; size: number; totalElements: number; totalPages: number };

export type FileDto = { id: number; url: string; originalName: string; contentType: string; sizeBytes: number; width?: number; height?: number; purpose: string; thumbUrl?: string };

export type Me = { id: number; email: string; fullName: string; phone?: string; roles: string[]; permissions: string[]; mustChangePassword: boolean };

// ---------------- usuarios
export type RoleRef = { id: number; name: string };
export type User = { id: number; email: string; fullName: string; phone?: string; active: boolean; roles: RoleRef[]; lastLoginAt?: string; locked: boolean; mustChangePassword: boolean; createdAt: string; version: number };
export type Role = { id: number; name: string; description?: string; systemRole: boolean; permissions: string[]; userCount: number; version: number };
export type Permission = { code: string; name: string; module: string; description?: string };

// ---------------- catálogo
export type Category = { id: number; name: string; code: string; description?: string; image?: FileDto; sortOrder: number; active: boolean; productCount: number; createdAt: string; updatedAt: string; version: number };
export type CostBasis = "PER_UNIT" | "PER_PRODUCT";
export type MaterialType = { id: number; name: string; code: string; defaultUnit?: string; sortOrder: number; active: boolean; materialCount: number; costBasis: CostBasis; version: number; standardPrice?: number | null; bulkPricing?: boolean };
export type PriceStatus = "CONFIRMED" | "PENDING" | "INACTIVE" | "PER_PRODUCT";
export type Material = {
  id: number; name: string; materialTypeId: number; materialTypeName?: string; image?: FileDto; unitCode: string; unitPrice?: number | null; effectiveUnitPrice?: number | null;
  ruleSummary?: string | null; priceStatus: PriceStatus; costBasis?: CostBasis; currency: string; supplierId?: number; supplierName?: string; active: boolean; productsCount: number; updatedAt: string; version: number;
};
export type Unit = { code: string; name: string; symbol: string; active: boolean };

export type Scaling = "LINEAR" | "AREA" | "FIXED";
export type Dimension = "LENGTH" | "WIDTH" | "HEIGHT" | "DIAMETER";
export type AdjustmentMethod = "PROPORTIONAL" | "BY_COMPONENTS";
export type ReferenceSource = "MATERIALS" | "SUPPLIER";
export type TimeUnit = "DAYS" | "WEEKS" | "MONTHS";
export type ChargeMode = "IN_COST" | "SEPARATE_CHARGE" | "ABSORBED";
/** Decisión 1: cómo se obtiene el costo de fabricación. */
export type CostMethod = "AUTOMATIC" | "MANUAL" | "MIXED";
/** Decisión 2: cómo se determina el precio de venta. */
export type PriceMethod = "AUTOMATIC" | "MANUAL";
/** Participación económica de un material en el producto. */
export type MaterialCostMode = "AUTOMATIC" | "MANUAL" | "INCLUDED" | "INFORMATIVE";
export type CostItemType = "SUPPLIER_BUDGET" | "MANUFACTURING" | "MATERIAL" | "SERVICE" | "OTHER";
export type ItemScaling = "LINEAR" | "AREA" | "FIXED" | "MANUAL";
export type CustomPriceMode = "RECALCULATE" | "PROPORTIONAL" | "SPECIAL";
export type PriceSource = "SUGGESTED" | "MANUAL" | "CUSTOM_RECALCULATED" | "CUSTOM_PROPORTIONAL" | "SPECIAL";
export type ConfigStatus = "READY" | "COST_PENDING" | "PRICE_PENDING";

export type ProductListItem = {
  id: number; baseCode: string; categoryId: number; categoryName: string; active: boolean; mainImage?: FileDto; dimensionsText?: string; manufacturingTimeText?: string;
  materialsCount: number; customDimensionsEnabled: boolean; unitPrice?: number | null; priceReady: boolean; updatedAt: string;
  costMethod: CostMethod; priceMethod: PriceMethod; costKnown: boolean; totalCost?: number | null; configStatus: ConfigStatus; costItemsCount: number;
};
export type ProductImage = { id: number; file: FileDto; main: boolean; sortOrder: number; caption?: string };
export type SupplierLink = { supplierId: number; supplierName: string; cost?: number; leadTimeDays?: number; notes?: string };
export type ProductMaterial = {
  id: number; materialId: number; name: string; materialTypeId: number; materialTypeName?: string; unitCode: string; quantity?: number | null; scaling: Scaling; materialActive: boolean;
  costBasis: CostBasis; productCost?: number | null;
  priceStatus: PriceStatus; unitPrice?: number | null; amount?: number | null; ruleSummary?: string | null; image?: FileDto;
  costMode: MaterialCostMode; includedInCostItemId?: number | null; counted: boolean;
};
/** Concepto de "Presupuestos y costos de fabricación" (sólo con permiso de costos). */
export type CostItem = {
  id: number; concept: string; supplierId?: number | null; supplierName?: string | null; materialId?: number | null; materialName?: string | null;
  costType: CostItemType; amount?: number | null; quantity: number; total?: number | null; scaling: ItemScaling; budgetDate?: string | null;
  budgetReference?: string | null; validationStatus: "CONFIRMED" | "FILE_PENDING_VALIDATION"; sourceReference?: string | null; notes?: string | null;
  active: boolean; sortOrder: number;
};
export type CustomDimensionsConfig = {
  enabled: boolean; referenceDimension?: Dimension; originalMeasure?: number; adjustmentMethod?: AdjustmentMethod; referenceCostSource?: ReferenceSource;
  supplierReferenceCost?: number | null; minMeasure?: number; maxMeasure?: number;
};
export type Issue = { code: string; message: string; materialId?: number };
export type PricingMode = "COST_PLUS" | "BASE_PLUS_OPTIONS" | "FIXED_PRICE";
export type LaborConcept = "CARPENTRY" | "UPHOLSTERY" | "OTHER";
export type OptionKind = "FABRIC" | "WOOD" | "MATERIAL";
export type OptionPricing = "CONSUMPTION" | "PER_PRODUCT";
export type ProductPricing = {
  valid: boolean; errors: Issue[]; unitPrice?: number | null; materialsCost?: number | null; manufacturingCost?: number | null; totalCost?: number | null; markupStrategy?: string; markupPercent?: number;
  warnings: Issue[]; costKnown: boolean; costItemsCost?: number | null; packagingCost?: number | null; freightCost?: number | null; logisticsCost?: number | null;
  suggestedPrice?: number | null; manualPrice?: number | null; priceSource?: PriceSource | null; estimatedProfit?: number | null; estimatedMarkupPercent?: number | null;
  estimatedMarginPercent?: number | null;
  laborCost?: number | null; optionsCost?: number | null; pricingMode: PricingMode; basePrice?: number | null;
};
/** Mano de obra fija: el concepto es lo que se muestra; el proveedor es información complementaria. */
export type ProductLabor = { id: number; concept: LaborConcept; label: string; amount?: number | null; pending: boolean; supplierId?: number; supplierName?: string; supplierServiceType?: string; notes?: string };
export type OptionMaterial = { materialId: number; name: string; typeId: number; typeName?: string; image?: FileDto; productCost?: number | null; pending: boolean; active: boolean };
export type ProductOption = {
  id: number; kind: OptionKind; label: string; pricing: OptionPricing; quantity?: number | null; unitCode?: string; scaling: Scaling; required: boolean;
  typeIds: number[]; typeNames: string[]; defaultMaterialId?: number; defaultMaterialName?: string; materials: OptionMaterial[];
};
export type ProductDetail = {
  id: number; baseCode: string; categoryId: number; categoryName: string; categoryCode: string; active: boolean;
  manufacturingTimeValue?: number; manufacturingTimeMax?: number; manufacturingTimeUnit?: TimeUnit; manufacturingTimeText?: string; internalNotes?: string;
  dimensionUnit: string; length?: number; width?: number; height?: number; diameter?: number; specialDimensions?: string; dimensionsText?: string;
  markupStrategy?: string; markupPercent?: number; packagingCost?: number; packagingMode: ChargeMode; freightCost?: number; freightMode: ChargeMode;
  customDimensions: CustomDimensionsConfig; materials: ProductMaterial[]; images: ProductImage[]; suppliers: SupplierLink[]; pricing: ProductPricing;
  setupWarnings: string[]; legacy?: { name?: string; baseCost?: number; fixedPrice?: number } | null; costsVisible: boolean;
  createdAt: string; updatedAt: string; createdByName?: string; updatedByName?: string; version: number;
  costMethod: CostMethod; priceMethod: PriceMethod; manualPrice?: number | null; manualPriceSource?: "MANUAL" | "SUGGESTED" | "CATALOG" | "FILE" | null;
  logisticsCost?: number | null; logisticsMode: ChargeMode; costValidation?: "CONFIRMED" | "FILE_PENDING_VALIDATION" | null; economicSource?: string | null;
  costItems: CostItem[];
  labor: ProductLabor[]; laborTotal?: number | null; options: ProductOption[]; pricingMode: PricingMode; basePrice?: number | null;
  freightAdjustable: boolean; packagingAdjustable: boolean;
};

// ---------------- precios
export type Step = { kind: "COST" | "PRICE" | "INFO"; label: string; detail?: string; amount?: number };
export type MaterialResult = {
  materialId: number; name: string; typeName?: string; unitCode: string; originalQuantity: number; quantity: number; scaling: Scaling; unitPrice?: number; amount?: number; ruleDescription?: string; pending: boolean;
  costMode?: MaterialCostMode; counted?: boolean; includedIn?: string | null; note?: string | null;
};
export type CostItemResult = {
  id?: number | null; concept: string; type?: CostItemType; supplierId?: number | null; supplierName?: string | null; unitAmount?: number | null; quantity: number;
  originalAmount?: number | null; amount?: number | null; scaling: ItemScaling; factor: number; estimated: boolean; overridden: boolean; pending: boolean;
};
export type CustomDimensionsInfo = {
  referenceDimension: Dimension; unit: string; originalMeasure: number; requestedMeasure: number; factor: number; method: AdjustmentMethod;
  originalDimensionsText?: string; requestedDimensionsText?: string;
};
export type CostDetail = {
  materialsCost: number; manufacturingCost: number; packagingCost: number; packagingMode: ChargeMode; freightCost: number; freightMode: ChargeMode; costForPrice: number; totalCost: number;
  markupStrategy?: string; markupPercent?: number; estimatedProfit?: number; estimatedMarginPercent?: number; materials: MaterialResult[];
  referenceSource?: ReferenceSource; referenceCost?: number; adjustedCost?: number; costDifference?: number;
  costMethod?: CostMethod; costKnown?: boolean; costItems?: CostItemResult[]; costItemsCost?: number; logisticsCost?: number; logisticsMode?: ChargeMode;
  suggestedPrice?: number | null; estimatedMarkupPercent?: number | null;
};
export type MaterialChoice = { materialId: number; name: string; typeName?: string; materialTypeId?: number; unitCode: string; quantity?: number | null; costMode?: MaterialCostMode; note?: string | null };
export type CostItemChoice = { id: number; concept: string; supplierName?: string | null; amount?: number | null; scaling: ItemScaling; overridden: boolean };
/** Personalización de una partida de cotización (nunca modifica el producto). */
export type LineOverrides = {
  materials?: { materialId: number; replacementMaterialId?: number | null; quantity?: number | null }[] | null;
  costItems?: { costItemId: number; amount: number }[] | null;
  customPriceMode?: CustomPriceMode | null; specialUnitPrice?: number | null;
};
export type PricingResponse = {
  valid: boolean; errors: Issue[]; warnings: Issue[]; productId: number; baseCode: string; categoryName?: string; dimensionsText?: string; manufacturingTimeText?: string;
  customDimensions?: CustomDimensionsInfo | null; originalUnitPrice?: number; unitPrice: number; priceDifference?: number; quantity: number; grossAmount: number; discountAmount: number;
  netAmount: number; applyTax: boolean; taxRate: number; taxAmount: number; total: number; separateFreight: number; separatePackaging: number; steps: Step[]; cost?: CostDetail; notice?: string;
  priceMethod?: PriceMethod; priceSource?: PriceSource | null; manualPrice?: number | null; materials?: MaterialChoice[]; costItems?: CostItemChoice[];
  pricingMode: PricingMode; basePrice?: number | null; personalizationAdjustment?: number | null; labor: LaborLine[]; laborTotal?: number | null; options: OptionLine[];
  freight: ChargeInfo; packaging: ChargeInfo; costsVisible: boolean;
};
export type LaborLine = { concept: LaborConcept; label: string; supplierName?: string; amount?: number | null; pending: boolean };
export type OptionLine = { optionId: number; kind: OptionKind; label: string; materialId?: number; materialName?: string; typeName?: string; quantity?: number | null; unitCode?: string; unitPrice?: number | null; amount?: number | null; pending: boolean };
export type ChargeInfo = { mode: ChargeMode; amount?: number | null; productAmount?: number | null; adjustable: boolean; adjusted: boolean; description: string };
export type Selection = { optionId: number; materialId: number };
export type Candidate = {
  materialId: number; name: string; typeId: number; typeName?: string; image?: FileDto; unitCode: string; unitPrice?: number | null; amount?: number | null;
  priceDelta?: number | null; isDefault: boolean; pending: boolean; pendingReason?: string;
};
export type ConfiguratorOption = { id: number; kind: OptionKind; label: string; pricing: OptionPricing; quantity?: number | null; unitCode?: string; required: boolean; defaultMaterialId?: number; candidates: Candidate[] };
export type Configurator = {
  productId: number; baseCode: string; categoryName?: string; dimensionsText?: string; manufacturingTimeText?: string; image?: FileDto; pricingMode: PricingMode; basePrice?: number | null;
  labor: LaborLine[]; laborTotal?: number | null; options: ConfiguratorOption[]; freight: ChargeInfo; packaging: ChargeInfo; defaultValid: boolean; defaultErrors: Issue[];
  defaultUnitPrice?: number | null; costsVisible: boolean; active: boolean;
};
export type OptionResult = { optionId: number; kind: OptionKind; label: string; materialId?: number; materialName?: string; typeName?: string; quantity?: number; unitCode?: string; unitPrice?: number; amount?: number; pending: boolean };
export type CustomDimensionsRequest = { unit: string; length?: number | null; width?: number | null; height?: number | null; diameter?: number | null };
export type CompositionPreview = {
  valid: boolean; errors: Issue[]; materials: MaterialResult[]; materialsCount: number; materialsCost?: number; manufacturingCost?: number; totalCost?: number | null; markupStrategy?: string; markupPercent?: number; unitPrice?: number | null;
  warnings: Issue[]; costMethod: CostMethod; priceMethod: PriceMethod; costKnown: boolean; costItems: CostItemResult[]; costItemsCost?: number; logisticsCost?: number;
  packagingCost?: number; freightCost?: number; suggestedPrice?: number | null; salePrice?: number | null; estimatedProfit?: number | null;
  estimatedMarkupPercent?: number | null; estimatedMarginPercent?: number | null;
  laborCost?: number; optionsCost?: number; options: OptionResult[]; packagingMode?: ChargeMode; freightMode?: ChargeMode; separateCharges?: number;
  pricingMode: PricingMode; basePrice?: number | null;
};

export type RuleType = "UNIT_PRICE" | "PERCENTAGE" | "FIXED_AMOUNT" | "PER_UNIT" | "NO_CHANGE" | "PERCENT_OF_UNIT_PRICE" | "MATERIAL_SUBSTITUTION" | "REPLACE_COMPONENT";
export type BaseType = "MATERIAL_UNIT_PRICE" | "REFERENCE_PRICE" | "CONSUMED_QUANTITY" | "NONE" | "BASE_COST" | "COMPONENT";
export type PricingRule = {
  id: number; name: string; description?: string; targetType: string; materialId?: number; materialName?: string; materialTypeName?: string; materialUnitCode?: string;
  materialUnitPrice?: number | null; productId?: number; productCode?: string; ruleType: RuleType; baseType: BaseType; value: number; referencePrice?: number | null; unitCode?: string;
  active: boolean; legacy: boolean; summary: string; updatedAt: string; version: number;
};

// ---------------- clientes y proveedores
export type Customer = { id: number; firstName: string; lastName?: string; displayName: string; tradeName?: string; legalName?: string; whatsapp?: string; email?: string; address?: string; city?: string; state?: string; postalCode?: string; rfc?: string; taxRegime?: string; taxNotes?: string; notes?: string; active: boolean; createdAt: string; updatedAt: string; version: number };
export type DuplicateWarning = { id: number; displayName: string; whatsapp?: string; email?: string; reason: string };
export type Supplier = { id: number; tradeName: string; legalName?: string; contactName?: string; phone?: string; email?: string; address?: string; specialties?: string; paymentTerms?: string; leadTimeDays?: number; notes?: string; active: boolean; createdAt: string; updatedAt: string; version: number; serviceType?: string | null };
export type SupplierProduct = { productId: number; baseCode: string; name?: string; cost?: number; leadTimeDays?: number; notes?: string };
/** Presupuesto de referencia de un proveedor en un producto (no es una orden ni un pago). */
export type SupplierProductCost = {
  costItemId: number; productId: number; baseCode: string; categoryName?: string; dimensionsText?: string; concept: string; amount?: number | null; quantity: number;
  total?: number | null; scaling: ItemScaling; budgetDate?: string | null; budgetReference?: string | null; validationStatus: string; active: boolean;
};
export type SupplierMaterial = { materialId: number; code?: string; name: string; typeName: string; cost?: number; notes?: string; primary: boolean };

// ---------------- documentos
export type PdfOptions = {
  logo?: boolean; whatsapp?: boolean; photos?: boolean; category?: boolean; measures?: boolean; materials?: boolean; manufacturingTime?: boolean;
  freight?: boolean; packaging?: boolean; conditions?: boolean; notes?: boolean; paymentHistory?: boolean; paymentDetails?: boolean;
};

// ---------------- cotizaciones
export type QuotationStatus = "DRAFT" | "ISSUED" | "SENT" | "ACCEPTED" | "REJECTED" | "EXPIRED" | "CONVERTED" | "CANCELLED";
export type QuotationListItem = { id: number; folio: string; revisionNumber: number; customerId: number; customerName: string; status: QuotationStatus; quoteDate: string; validUntil: string; responsibleName: string; total: number; itemsCount: number; orderId?: number; orderFolio?: string; createdAt: string };
export type CustomLine = {
  unit: string; referenceDimension: Dimension; originalMeasure: number; requestedMeasure: number; requestedLength?: number; requestedWidth?: number; requestedHeight?: number; requestedDiameter?: number;
  originalDimensionsText?: string; requestedDimensionsText?: string; factor: number; method: AdjustmentMethod; referenceCostSource?: ReferenceSource; referenceCost?: number; adjustedCost?: number; calculatedAt?: string;
};
export type QuotationItem = {
  id: number; sortOrder: number; productId: number; categoryName?: string; baseCode: string; imageFileId?: number; imageUrl?: string; description?: string; dimensionsText?: string;
  materialsText?: string; manufacturingTimeText?: string; customDimensions: boolean; custom?: CustomLine | null; quantity: number; unitPrice: number;
  discountType?: "PERCENT" | "AMOUNT"; discountValue: number; discountAmount: number; grossAmount: number; netAmount: number; separateFreight: number; separatePackaging: number;
  unitCost?: number; totalCost?: number; pricingSteps?: Step[]; overrides?: LineOverrides | null; priceSource?: PriceSource | null; costKnown: boolean;
  options: { label: string; value: string }[]; components: ItemComponent[]; selections: Selection[]; freightAmount?: number | null; packagingAmount?: number | null;
  manualPrice: boolean; optionsText?: string | null;
};
/** Concepto histórico de la partida (importes internos sólo con permiso de costos). */
export type ItemComponent = {
  kind: "LABOR" | "OPTION" | "MATERIAL" | "FREIGHT" | "PACKAGING"; concept?: string; optionId?: number; label: string; materialId?: number; materialName?: string;
  materialTypeName?: string; supplierName?: string; quantity?: number | null; unitCode?: string; unitPrice?: number | null; amount?: number | null; chargeMode?: ChargeMode; fixed: boolean; adjusted: boolean;
};
export type QuotationDetail = {
  id: number; folio: string; rootId?: number; revisionOfId?: number; revisionNumber: number; customer: { id: number; name: string; whatsapp?: string; email?: string };
  status: QuotationStatus; quoteDate: string; validUntil: string; responsibleId: number; responsibleName: string; deliveryAddress?: string; notes?: string;
  terms: { title: string; body: string }[]; currency: string; applyTax: boolean; taxRate: number; advancePercent: number; generalDiscountType?: "PERCENT" | "AMOUNT"; generalDiscountValue: number;
  freightAmount: number; packagingAmount: number; productsSubtotal: number; lineDiscountsTotal: number; generalDiscountAmount: number; taxBase: number; taxAmount: number; total: number;
  advanceRequired: number; balanceAfterAdvance: number; totalCost?: number; estimatedProfit?: number; items: QuotationItem[];
  orderId?: number; orderFolio?: string; revisions: { id: number; folio: string; revisionNumber: number; status: QuotationStatus }[]; allowedActions: string[]; pdfOptions: PdfOptions;
  issuedAt?: string; sentAt?: string; acceptedAt?: string; rejectedAt?: string; cancelledAt?: string; statusReason?: string; createdAt: string; updatedAt: string; version: number;
};
export type ConvertResult = { orderId: number; orderFolio: string; alreadyConverted: boolean };

// ---------------- pedidos y pagos
export type OrderStatus = "PENDING_CONFIRMATION" | "CONFIRMED" | "IN_PRODUCTION" | "READY_FOR_DELIVERY" | "DELIVERED" | "CANCELLED";
export type FinancialStatus = "NO_PAYMENTS" | "PARTIAL_ADVANCE" | "ADVANCE_COVERED" | "PARTIAL_PAYMENT" | "PAID" | "CREDIT_BALANCE";
export type OrderListItem = { id: number; folio: string; quotationId: number; quotationFolio?: string; customerId: number; customerName: string; status: OrderStatus; financialStatus: FinancialStatus; total: number; advanceRequired: number; totalPaid?: number; balance?: number; advancePending?: number; estimatedDelivery?: string; createdAt: string };
export type OrderItem = {
  id: number; productId: number; categoryName?: string; baseCode: string; description?: string; optionsText?: string; dimensionsText?: string; materialsText?: string; manufacturingTimeText?: string;
  imageUrl?: string; customDimensions: boolean; custom?: CustomLine | null; quantity: number; unitPrice: number; grossAmount: number; discountAmount: number; netAmount: number; unitCost?: number;
  components?: ItemComponent[];
};
export type Assignment = { id: number; supplierId: number; supplierName: string; description: string; agreedCost?: number; advanceRequired?: number; totalPaid?: number; balance?: number; advancePending?: number; estimatedDelivery?: string; conditions?: string; status: string; itemIds: number[]; version: number };
export type OrderDetail = {
  id: number; folio: string; quotationId: number; quotationFolio?: string; customerId: number; customerName: string; customerWhatsapp?: string; customerEmail?: string;
  status: OrderStatus; financialStatus: FinancialStatus; estimatedDelivery?: string; deliveryAddress?: string; notes?: string; quotationNotes?: string; currency: string;
  productsSubtotal: number; discountAmount: number; freightAmount: number; packagingAmount: number; subtotal: number; applyTax: boolean; taxRate: number; taxAmount: number; total: number;
  advancePercent: number; advanceRequired: number; totalPaid?: number; balance?: number; advancePending?: number; estimatedCost?: number; suppliersAgreedTotal?: number; suppliersPaidTotal?: number; suppliersBalance?: number;
  estimatedProfit?: number; items: OrderItem[]; suppliers: Assignment[]; terms: { title: string; body: string }[]; pdfOptions: PdfOptions; allowedStatuses: OrderStatus[];
  history: { at: string; userEmail?: string; action: string; description: string }[]; confirmedAt?: string; deliveredAt?: string; cancelledAt?: string; cancelReason?: string; createdAt: string; version: number;
};
export type Payment = {
  id: number; folio: string; type: "CUSTOMER" | "SUPPLIER"; orderId: number; orderFolio?: string; partyId: number; partyName?: string; orderSupplierId?: number; paymentDate: string; amount: number;
  currency: string; method: string; kind: string; reference?: string; attachment?: FileDto; notes?: string; status: "VALID" | "VOIDED"; voidReason?: string; voidedByName?: string; voidedAt?: string;
  createdByName?: string; createdAt: string;
};
export type Receivable = { orderId: number; orderFolio: string; customerId: number; customerName: string; total: number; advanceRequired: number; paid: number; balance: number; advancePending: number; estimatedDelivery?: string; status: OrderStatus; financialStatus: FinancialStatus };
export type Payable = { assignmentId: number; orderId: number; orderFolio: string; supplierId: number; supplierName: string; description: string; agreedCost: number; advanceRequired: number; paid: number; balance: number; estimatedDelivery?: string; status: string };
export type FinanceSummary = { receivableTotal?: number; payableTotal?: number; collectedInPeriod?: number; paidInPeriod?: number; difference?: number };
export type LedgerOrder = { orderId: number; orderFolio: string; customerId: number; customerName: string; status: OrderStatus; total: number; paid: number; balance: number; createdAt: string };
export type LedgerEntry = {
  paymentId: number; folio: string; paymentDate: string; createdAt: string; orderId: number; orderFolio: string; customerId: number; customerName: string; amount: number; method: string;
  reference?: string; status: "VALID" | "VOIDED"; voidReason?: string; orderTotal: number; paidAfter: number; balanceAfter: number;
};
export type CustomerLedger = { indicators: { advancePaid: number; balance: number }; orders: LedgerOrder[]; history: LedgerEntry[] };

// ---------------- dashboard
export type DashboardSummary = { from: string; to: string; activeProducts: number; categories: number; pendingQuotations: number; acceptedQuotations: number; activeOrders: number; ordersPendingAdvance: number; quotedAmount?: number; soldAmount?: number; receivableTotal?: number; payableTotal?: number; collectedInPeriod?: number; paidInPeriod?: number };
export type DashboardCharts = { months: { month: string; quotations: number; quoted?: number; sold?: number; collected?: number; paid?: number }[]; ordersByStatus: { status: string; count: number }[] };
export type Activity = { at: string; userEmail?: string; action: string; entityType: string; entityId?: string; description: string };

// ---------------- configuración y auditoría
export type Company = { tradeName: string; legalName?: string; phone?: string; email?: string; address?: string; rfc?: string; taxInfo?: string; website?: string; logo?: FileDto; version: number };
export type Commercial = { currency: string; taxRate: number; markupStrategy?: string; markupPercent?: number; markupConfigured: boolean; maxDiscountPercent: number; quotationValidityDays: number; advancePercent: number; defaultManufacturingDays?: number; allowCustomerCredit: boolean; freightTaxable: boolean; timezone: string; version: number };
export type Term = { id?: number; title: string; body: string; sortOrder?: number; active: boolean };
export type DocumentTemplates = { quotationPrefix: string; quotationPadding: number; quotationNext: number; orderPrefix: string; orderPadding: number; orderNext: number; footerNote?: string; terms: Term[] };
export type AuditEntry = { id: number; userId?: number; userEmail?: string; action: string; entityType: string; entityId?: string; description: string; beforeData?: string; afterData?: string; createdAt: string };

// ---------------- precios masivos y revisión
export type BulkPreview = {
  typeId: number; typeName: string; typeCode: string; currentStandardPrice?: number | null; newPrice: number; unit: string; total: number; affected: number; unchanged: number;
  rows: { materialId: number; name: string; active: boolean; currentPrice?: number | null; currentUnit: string; newPrice: number; newUnit: string; changes: boolean }[];
  excluded: { materialId: number; name: string; reason: string }[]; notice: string;
};
export type MaterialReview = {
  types: { typeId: number; typeName: string; code: string; bulkPricing: boolean; standardPrice?: number | null; defaultUnit?: string; total: number; atStandardPrice: number; pendingPrice: number; pendingClassification: number }[];
  notes: { id: number; migration: string; entityType: string; entityId?: number; note: string; createdAt: string }[];
  pending: { id: number; name: string; typeName: string; unitCode: string; reason: string }[]; pendingTotal: number;
};
export type ConsolidationReport = { groups: number; productsInvolved: number; items: { reason: string; categoryName: string; prefix: string; products: { id: number; baseCode: string; active: boolean; dimensionsText: string }[] }[]; notice: string };

// ---------------------------------------------------------------- Origen en el catálogo publicado (sólo lectura)
export interface CatalogSource {
  source: {
    document: string; page?: number; originalCatalogCode?: string; presentationLabel?: string; originalText?: string;
    upholstery?: string; notes: string[]; flags: string[]; pending: string[]; imageNote?: string; batch?: number;
  } | null;
  /** Precios publicados (sin IVA): referencia histórica, nunca costo ni precio operativo. */
  priceReferences: {
    id: number; document: string; page?: number; originalCatalogCode?: string; presentationLabel?: string; materialCondition?: string;
    referencePriceMxn?: number | null; originalText: string; taxIncluded: boolean;
    verificationStatus: "EXTRACTED" | "VERIFIED" | "PENDING_CONFIRMATION" | "CONFIRMED_BY_BARBARO"; sourceNotes?: string;
  }[];
  identifiedMaterials: { materialId: number; name: string; typeName: string; role?: string; alternativeGroup?: string; pricePending: boolean }[];
}
