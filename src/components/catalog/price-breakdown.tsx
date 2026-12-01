"use client";

import * as React from "react";
import type { PricingResponse } from "@/types/api";
import { money, percent } from "@/lib/format";
import { markupStrategy } from "@/lib/labels";
import { cn } from "@/lib/utils";

/**
 * Desglose de cálculo en lenguaje sencillo. Los pasos de costo sólo llegan desde la API cuando el
 * usuario tiene permiso; este componente nunca recibe ni oculta costos por su cuenta.
 */
export function PriceBreakdown({ result, compact }: { result: PricingResponse; compact?: boolean }) {
  const costSteps = result.steps.filter((s) => s.kind !== "PRICE");
  const priceSteps = result.steps.filter((s) => s.kind === "PRICE");
  return (
    <div className="space-y-4 text-sm">
      {result.cost && !compact && (
        <div>
          <p className="eyebrow mb-2">Costos internos</p>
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
            <span>Estrategia: {result.cost.markupStrategy ? `${markupStrategy[result.cost.markupStrategy]} ${percent(result.cost.markupPercent)}` : "Precio fijo / especial"}</span>
            {result.cost.estimatedProfit != null && (
              <span className="text-right">Utilidad bruta estimada: <b className="num text-charcoal">{money(result.cost.estimatedProfit)}</b>{result.cost.estimatedMarginPercent != null && ` (${percent(result.cost.estimatedMarginPercent)})`}</span>
            )}
          </div>
        </div>
      )}
      <div>
        {result.cost && !compact && <p className="eyebrow mb-2">Precio comercial</p>}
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
      </div>
    </div>
  );
}
