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

/** Tipos de regla vigentes: una regla por material, siempre con base explícita. */
export const ruleType: Record<string, { label: string; help: string }> = {
  UNIT_PRICE: { label: "Precio autorizado por unidad", help: "Sustituye el precio del material por el importe indicado (por unidad de medida)." },
  PERCENTAGE: { label: "Porcentaje", help: "Suma un porcentaje sobre el precio del material o sobre un precio de referencia." },
  FIXED_AMOUNT: { label: "Importe fijo por producto", help: "Suma una cantidad fija en pesos al costo del material en cada producto." },
  PER_UNIT: { label: "Importe por unidad consumida", help: "Suma pesos por cada unidad que consume el producto (metro, m², pieza…)." },
  NO_CHANGE: { label: "Sin ajuste", help: "Usa el precio capturado del material sin modificarlo." },
};

export const legacyRuleType: Record<string, string> = {
  PERCENT_OF_UNIT_PRICE: "Porcentaje sobre precio (histórica)", MATERIAL_SUBSTITUTION: "Sustitución de material (histórica)", REPLACE_COMPONENT: "Reemplazo de componente (histórica)",
};

export const baseType: Record<string, string> = {
  MATERIAL_UNIT_PRICE: "Precio del material", REFERENCE_PRICE: "Precio de referencia", CONSUMED_QUANTITY: "Cantidad consumida", NONE: "Sin base",
  BASE_COST: "Costo base (histórica)", COMPONENT: "Componente (histórica)",
};

export const priceStatus: Record<string, { label: string; tone: Tone }> = {
  CONFIRMED: { label: "Precio confirmado", tone: "success" },
  PENDING: { label: "Precio pendiente", tone: "warning" },
  INACTIVE: { label: "Inactivo", tone: "neutral" },
  PER_PRODUCT: { label: "Precio por mueble (carpintero)", tone: "neutral" },
};

/** Cómo se costea un material dentro de un producto. */
export const costBasisLabel: Record<string, string> = {
  PER_PRODUCT: "Precio del carpintero",
  PER_UNIT: "Cantidad × precio",
};

export const unitName: Record<string, string> = { PZA: "Pieza", ML: "Metro lineal", M2: "Metro cuadrado", JGO: "Juego", SRV: "Servicio" };

export const timeUnit: Record<string, { one: string; many: string }> = {
  DAYS: { one: "día", many: "días" }, WEEKS: { one: "semana", many: "semanas" }, MONTHS: { one: "mes", many: "meses" },
};

export const dimensionLabel: Record<string, string> = { LENGTH: "Largo", WIDTH: "Ancho", HEIGHT: "Alto", DIAMETER: "Diámetro" };

export const scalingLabel: Record<string, string> = { LINEAR: "Proporcional a la medida", AREA: "Proporcional al área", FIXED: "Fijo (no cambia)" };

export const adjustmentMethod: Record<string, { label: string; help: string }> = {
  PROPORTIONAL: { label: "A · Proporcional (regla de tres)", help: "Costo de referencia × (medida solicitada ÷ medida original)." },
  BY_COMPONENTS: { label: "B · Por componentes", help: "Escala sólo las cantidades de los materiales marcados como proporcionales." },
};

export const referenceSource: Record<string, { label: string; help: string }> = {
  MATERIALS: { label: "Materiales del producto", help: "El costo de referencia es la suma de su lista de materiales." },
  SUPPLIER: { label: "Costo del proveedor", help: "El costo de referencia es el que cotiza el proveedor por la pieza completa. No se suma a los materiales." },
};

export const chargeMode: Record<string, string> = {
  IN_COST: "Incluido en el precio (lleva margen)",
  SEPARATE_CHARGE: "Cargo independiente en la cotización",
  ABSORBED: "Absorbido por Barbaro (no se cobra)",
};

/** Decisión 1: costo de fabricación. */
export const costMethod: Record<string, { label: string; short: string; help: string }> = {
  AUTOMATIC: { label: "Automático por materiales", short: "Automático", help: "Cantidad × precio de cada material (p. ej. 8 m de tela × $500)." },
  MANUAL: { label: "Importes manuales", short: "Manual", help: "Presupuestos de proveedores o costos capturados directamente (p. ej. carpintería $20,000)." },
  MIXED: { label: "Mixto", short: "Mixto", help: "Presupuestos de proveedores + materiales calculados (p. ej. Miguel $15,000 + 12 m de tela)." },
};

/** Decisión 2: precio de venta. */
export const priceMethod: Record<string, { label: string; short: string; help: string }> = {
  AUTOMATIC: { label: "Automático", short: "Automático", help: "Costo total × estrategia comercial (incremento o margen)." },
  MANUAL: { label: "Precio establecido", short: "Manual", help: "Tú decides el precio de venta. No cambia al cambiar costos; sólo cambia la ganancia." },
};

export const materialCostMode: Record<string, { label: string; help: string }> = {
  AUTOMATIC: { label: "Calcular: cantidad × precio", help: "Usa el precio vigente del material." },
  MANUAL: { label: "Importe por mueble (p. ej. carpintero)", help: "Costo propio de este producto, como el precio del carpintero (no cambia el precio del material)." },
  INCLUDED: { label: "Incluido en un presupuesto", help: "Ya está dentro de un presupuesto: no se suma otra vez." },
  INFORMATIVE: { label: "Sólo informativo", help: "Describe el mueble; no interviene en el costo." },
};

export const itemScaling: Record<string, string> = {
  LINEAR: "Proporcional a la medida", AREA: "Proporcional a la superficie", FIXED: "Fijo (no cambia)", MANUAL: "Manual (pedir nuevo importe)",
};

export const costItemType: Record<string, string> = {
  SUPPLIER_BUDGET: "Presupuesto de proveedor", MANUFACTURING: "Costo de fabricación", MATERIAL: "Material", SERVICE: "Servicio", OTHER: "Otro",
};

export const priceSource: Record<string, string> = {
  SUGGESTED: "Precio automático", MANUAL: "Precio establecido", CUSTOM_RECALCULATED: "Recalculado con el costo estimado",
  CUSTOM_PROPORTIONAL: "Precio establecido ajustado a la medida", SPECIAL: "Precio especial autorizado",
};

export const customPriceMode: Record<string, { label: string; help: string }> = {
  RECALCULATE: { label: "Recalcular con el costo", help: "Costo estimado por medidas × estrategia comercial." },
  PROPORTIONAL: { label: "Ajustar el precio establecido", help: "Precio de catálogo × (medida solicitada ÷ medida original)." },
  SPECIAL: { label: "Precio especial", help: "Captura directamente el precio de esta partida." },
};

export const configStatus: Record<string, { label: string; tone: Tone }> = {
  READY: { label: "Listo", tone: "success" },
  COST_PENDING: { label: "Costo pendiente", tone: "warning" },
  PRICE_PENDING: { label: "Precio pendiente", tone: "danger" },
};

export const markupStrategy: Record<string, string> = {
  MARKUP_ON_COST: "Incremento sobre costo",
  MARGIN_ON_SALE: "Margen sobre venta",
};


export const actionLabel: Record<string, string> = {
  QUOTATION_CREATED: "Cotización creada", QUOTATION_ISSUED: "Cotización emitida", QUOTATION_STATUS_CHANGED: "Cambio en cotización",
  ORDER_CREATED: "Pedido registrado", ORDER_STATUS_CHANGED: "Cambio de estado del pedido", CUSTOMER_PAYMENT_REGISTERED: "Cobro registrado",
  SUPPLIER_PAYMENT_REGISTERED: "Pago a proveedor", CUSTOMER_PAYMENT_VOIDED: "Cobro anulado", SUPPLIER_PAYMENT_VOIDED: "Pago anulado",
  PRODUCT_CREATED: "Producto creado", PRODUCT_UPDATED: "Producto modificado", PRODUCT_PRICE_CHANGED: "Cambio de costo/precio",
  PRODUCT_COSTS_CHANGED: "Cambio de presupuestos de fabricación",
  MATERIAL_PRICE_CHANGED: "Cambio de precio de material", PRICING_RULE_CREATED: "Regla de precio creada", PRICING_RULE_UPDATED: "Regla de precio modificada",
};

// ---------------- configurador de producto (tercera iteración)
export const laborConcept: Record<string, string> = {
  CARPENTRY: "Mano de obra de carpintería",
  UPHOLSTERY: "Mano de obra de tapicería",
  OTHER: "Otra mano de obra fija",
};

export const optionKind: Record<string, { label: string; help: string }> = {
  FABRIC: { label: "Tela", help: "El cliente elige la tela; se cobra el consumo en metros lineales por el precio vigente de la tela." },
  WOOD: { label: "Madera", help: "El cliente elige la madera entre las compatibles, con el importe de cada una para este mueble." },
  MATERIAL: { label: "Otro material", help: "Cualquier otro material personalizable (piel, cantera, herrería…)." },
};

export const optionPricing: Record<string, { label: string; help: string }> = {
  CONSUMPTION: { label: "Consumo × precio vigente", help: "Cantidad por mueble (p. ej. 10 m) × precio por unidad del material elegido." },
  PER_PRODUCT: { label: "Importe por mueble", help: "Cada material compatible tiene su importe para este mueble (p. ej. el que da el carpintero por la madera)." },
};

export const pricingMode: Record<string, { label: string; help: string }> = {
  COST_PLUS: { label: "Calculado", help: "Precio = costo (mano de obra + materiales + opciones) con la estrategia de ganancia." },
  BASE_PLUS_OPTIONS: { label: "Precio base + ajustes", help: "Precio base de la configuración predeterminada; al cambiar tela o madera se suma o resta la diferencia de costo con la misma estrategia." },
  FIXED_PRICE: { label: "Precio fijo", help: "El precio no cambia con la personalización (sólo describe la partida)." },
};

/** Servicio del proveedor, independiente de su nombre. */
export const serviceType: Record<string, string> = {
  CARPENTRY: "Carpintería", UPHOLSTERY: "Tapicería", FREIGHT: "Flete", PACKAGING: "Emplaye", MATERIALS: "Materiales", OTHER: "Otro",
};
