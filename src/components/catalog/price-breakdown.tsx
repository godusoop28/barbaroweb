"use client";

import * as React from "react";
import type { PricingResponse } from "@/types/api";
import { money, number, percent } from "@/lib/format";
import { adjustmentMethod, dimensionLabel, markupStrategy, priceSource, referenceSource } from "@/lib/labels";
import { cn } from "@/lib/utils";

/**
 * Desglose del cálculo en lenguaje sencillo. Los costos sólo llegan desde la API cuando el usuario
 * tiene permiso; este componente nunca recibe ni oculta costos por su cuenta.
 */
export function PriceBreakdown({ result, compact }: { result: PricingResponse; compact?: boolean }) {
  const costSteps = result.steps.filter((s) => s.kind !== "PRICE");
  const priceSteps = result.steps.filter((s) => s.kind === "PRICE");
  const c = result.customDimensions;
  return (
    <div className="space-y-4 text-sm">
      {c && (
        <div className="rounded-xl border border-line bg-ivory px-4 py-3">
          <p className="eyebrow mb-1">Medida especial</p>
          <p>{dimensionLabel[c.referenceDimension]}: <span className="num">{number(c.originalMeasure)} → {number(c.requestedMeasure)} {c.unit}</span> · factor <span className="num">{number(c.factor)}</span></p>
          <p className="text-xs text-stone">{adjustmentMethod[c.method]?.label}{c.requestedDimensionsText && ` · ${c.requestedDimensionsText}`}</p>
          {result.originalUnitPrice != null && (
            <p className="mt-1 text-xs text-stone">Precio con medidas originales: <span className="num">{money(result.originalUnitPrice)}</span> · diferencia <span className="num">{money(result.priceDifference)}</span></p>
          )}
        </div>
      )}
      {result.cost && !compact && (
        <div>
          <p className="eyebrow mb-2">Costos internos</p>
          {result.cost.referenceSource && result.cost.referenceCost != null && (
            <p className="mb-2 text-xs text-stone">Costo de referencia ({referenceSource[result.cost.referenceSource]?.label}): <span className="num">{money(result.cost.referenceCost)}</span>
              {result.cost.adjustedCost != null && <> → ajustado <span className="num">{money(result.cost.adjustedCost)}</span></>}</p>
          )}
          <ul className="space-y-1.5">
            {costSteps.map((s, i) => (
              <li key={i} className={cn("flex items-start justify-between gap-3", s.label === "Costo total" && "border-t border-line pt-1.5 font-medium")}>
                <span className="min-w-0">
                  <span className={cn(s.kind === "INFO" ? "text-stone" : "text-charcoal")}>{s.label}</span>
                  {s.detail && <span className="block text-xs text-stone">{s.detail}</span>}
                </span>
                {s.amount !== undefined && s.amount !== null && <span className="num shrink-0">{money(s.amount)}</span>}
              </li>
            ))}
          </ul>
          <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-ivory px-3 py-2 text-xs text-stone">
            <span>Estrategia: {result.cost.markupStrategy ? `${markupStrategy[result.cost.markupStrategy]} ${percent(result.cost.markupPercent)}` : "Sin definir"}</span>
            {result.cost.estimatedProfit != null ? (
              <span className="text-right">Ganancia bruta estimada: <b className={cn("num", result.cost.estimatedProfit < 0 ? "text-danger" : "text-charcoal")}>{money(result.cost.estimatedProfit)}</b>
                {result.cost.estimatedMarginPercent != null && ` · margen ${percent(result.cost.estimatedMarginPercent)}`}
                {result.cost.estimatedMarkupPercent != null && ` · incremento ${percent(result.cost.estimatedMarkupPercent)}`}</span>
            ) : result.cost.costKnown === false ? <span className="text-right">Ganancia no disponible: hay costos pendientes.</span> : null}
            {result.cost.suggestedPrice != null && result.priceSource !== "SUGGESTED" && result.priceSource !== "CUSTOM_RECALCULATED" && (
              <span>Precio sugerido: <b className="num text-charcoal">{money(result.cost.suggestedPrice)}</b></span>
            )}
          </div>
          {result.warnings.length > 0 && (
            <ul className="mt-2 list-disc space-y-0.5 rounded-lg bg-warning-soft px-6 py-2 text-xs text-warning">{result.warnings.map((w, i) => <li key={i}>{w.message}</li>)}</ul>
          )}
        </div>
      )}
      <div>
        {result.cost && !compact && <p className="eyebrow mb-2">Precio comercial</p>}
        {result.priceSource && result.priceSource !== "SUGGESTED" && <p className="mb-2 text-xs text-stone">{priceSource[result.priceSource]}</p>}
        <ul className="space-y-1.5">
          {priceSteps.map((s, i) => (
            <li key={i} className={cn("flex items-start justify-between gap-3", s.label === "Total" && "border-t border-line pt-2 text-base font-semibold text-coffee")}>
              <span className="min-w-0">{s.label}{s.detail && <span className="block text-xs font-normal text-stone">{s.detail}</span>}</span>
              {s.amount !== undefined && s.amount !== null && <span className="num shrink-0">{money(s.amount)}</span>}
            </li>
          ))}
        </ul>
        {(result.separateFreight > 0 || result.separatePackaging > 0) && (
          <p className="mt-2 text-xs text-stone">Flete ({money(result.separateFreight)}) y embalaje ({money(result.separatePackaging)}) se cobran aparte en la cotización.</p>
        )}
        {result.notice && <p className="mt-2 text-xs text-stone">{result.notice}</p>}
      </div>
    </div>
  );
}
