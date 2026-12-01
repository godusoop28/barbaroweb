/** Textos en español sencillo para estados y valores internos (nunca mostrar códigos técnicos). */
export type Tone = "neutral" | "success" | "warning" | "danger" | "info" | "accent";

export const quotationStatus: Record<string, { label: string; tone: Tone }> = {
  DRAFT: { label: "Borrador", tone: "neutral" },
  ISSUED: { label: "Emitida", tone: "info" },
  SENT: { label: "Enviada", tone: "accent" },
  ACCEPTED: { label: "Aceptada", tone: "success" },
  REJECTED: { label: "Rechazada", tone: "danger" },
  EXPIRED: { label: "Vencida", tone: "warning" },
  CONVERTED: { label: "Convertida en pedido", tone: "success" },
  CANCELLED: { label: "Cancelada", tone: "neutral" },
};

export const orderStatus: Record<string, { label: string; tone: Tone }> = {
  PENDING_CONFIRMATION: { label: "Pendiente de confirmación", tone: "warning" },
  CONFIRMED: { label: "Confirmado", tone: "info" },
  IN_PRODUCTION: { label: "En fabricación", tone: "accent" },
  READY_FOR_DELIVERY: { label: "Listo para entrega", tone: "info" },
  DELIVERED: { label: "Entregado", tone: "success" },
  CANCELLED: { label: "Cancelado", tone: "neutral" },
};

export const financialStatus: Record<string, { label: string; tone: Tone }> = {
  NO_PAYMENTS: { label: "Sin pagos", tone: "danger" },
  PARTIAL_ADVANCE: { label: "Anticipo parcial", tone: "warning" },
  ADVANCE_COVERED: { label: "Anticipo cubierto", tone: "info" },
  PARTIAL_PAYMENT: { label: "Pago parcial", tone: "accent" },
  PAID: { label: "Liquidado", tone: "success" },
  CREDIT_BALANCE: { label: "Saldo a favor", tone: "warning" },
};

export const assignmentStatus: Record<string, { label: string; tone: Tone }> = {
  PENDING: { label: "Pendiente", tone: "warning" },
  IN_PROGRESS: { label: "En proceso", tone: "accent" },
  DELIVERED: { label: "Entregado", tone: "success" },
  CANCELLED: { label: "Cancelado", tone: "neutral" },
};

export const paymentMethod: Record<string, string> = {
  TRANSFER: "Transferencia", CASH: "Efectivo", CARD: "Tarjeta", CHECK: "Cheque", OTHER: "Otro",
};

export const paymentKind: Record<string, string> = { ADVANCE: "Anticipo", PARTIAL: "Abono", SETTLEMENT: "Liquidación" };

export const ruleType: Record<string, { label: string; help: string }> = {
  PERCENTAGE: { label: "Incremento porcentual", help: "Suma un porcentaje del costo base o de un componente (ej. madera)." },
  FIXED_AMOUNT: { label: "Incremento fijo", help: "Suma una cantidad fija en pesos." },
  PER_UNIT: { label: "Incremento por unidad consumida", help: "Pesos por cada metro, metro cuadrado o pieza que consume el producto." },
  PERCENT_OF_UNIT_PRICE: { label: "Porcentaje sobre precio del material", help: "Porcentaje del precio por unidad del material estándar × consumo." },
  MATERIAL_SUBSTITUTION: { label: "Sustitución de material", help: "Cambia el material: si el estándar ya está incluido sólo suma la diferencia." },
  REPLACE_COMPONENT: { label: "Reemplazar componente", help: "Sustituye el costo de un componente por un nuevo importe." },
  NO_CHANGE: { label: "Sin incremento", help: "La opción está permitida y no cambia el precio." },
};

export const componentType: Record<string, string> = {
  WOOD: "Madera", UPHOLSTERY: "Tapicería", LABOR: "Mano de obra", HARDWARE: "Herrería / herrajes", STONE: "Piedra (mármol / cantera)", FINISH: "Acabado", OTHER: "Otro",
};

export const chargeMode: Record<string, string> = {
  IN_COST: "Incluido en el costo (lleva margen)",
  SEPARATE_CHARGE: "Cargo independiente en la cotización",
  ABSORBED: "Absorbido por la empresa (no se cobra)",
};

export const markupStrategy: Record<string, string> = {
  MARKUP_ON_COST: "Incremento sobre costo",
  MARGIN_ON_SALE: "Margen sobre venta",
};

export const targetType: Record<string, string> = { OPTION: "Opción de característica", MATERIAL: "Material", GRADE: "Rango comercial" };

export const actionLabel: Record<string, string> = {
  QUOTATION_CREATED: "Cotización creada", QUOTATION_ISSUED: "Cotización emitida", QUOTATION_STATUS_CHANGED: "Cambio en cotización",
  ORDER_CREATED: "Pedido registrado", ORDER_STATUS_CHANGED: "Cambio de estado del pedido", CUSTOMER_PAYMENT_REGISTERED: "Cobro registrado",
  SUPPLIER_PAYMENT_REGISTERED: "Pago a proveedor", CUSTOMER_PAYMENT_VOIDED: "Cobro anulado", SUPPLIER_PAYMENT_VOIDED: "Pago anulado",
  PRODUCT_CREATED: "Producto creado", PRODUCT_UPDATED: "Producto modificado", PRODUCT_PRICE_CHANGED: "Cambio de costo/precio",
  MATERIAL_PRICE_CHANGED: "Cambio de precio de material", PRICING_RULE_CREATED: "Regla de precio creada", PRICING_RULE_UPDATED: "Regla de precio modificada",
};
