import { Lock } from "lucide-react";
import { money, number } from "@/lib/format";
import type { ItemComponent } from "@/types/api";

/**
 * Configuración guardada de la partida (tela, madera, mano de obra fija…). Es una fotografía histórica:
 * no cambia si después se editan el producto o los precios. Los importes sólo llegan con permiso de costos.
 */
export function ItemComponents({ components, optionsText }: { components?: ItemComponent[]; optionsText?: string | null }) {
  const options = (components ?? []).filter((c) => c.kind === "OPTION");
  const labor = (components ?? []).filter((c) => c.kind === "LABOR");
  const charges = (components ?? []).filter((c) => (c.kind === "FREIGHT" || c.kind === "PACKAGING") && c.adjusted);
  if (!options.length && !labor.length && !charges.length) return optionsText ? <p className="text-xs text-charcoal">{optionsText}</p> : null;
  return (
    <div className="mt-1 space-y-0.5 text-xs">
      {options.map((c, i) => (
        <p key={`o${i}`}><span className="text-stone">{c.label}:</span> <span className="font-medium text-charcoal">{c.materialName ?? "—"}</span>
          {c.materialTypeName && <span className="text-stone"> · {c.materialTypeName}</span>}
          {c.quantity != null && <span className="text-stone"> · {number(c.quantity)} {c.unitCode}</span>}
          {c.amount != null && <span className="num text-stone"> · {money(c.amount)}</span>}</p>
      ))}
      {labor.length > 0 && (
        <p className="inline-flex flex-wrap items-center gap-1 text-stone"><Lock className="h-3 w-3" />
          {labor.map((c) => `${c.label}${c.amount != null ? ` ${money(c.amount)}` : ""}`).join(" · ")}</p>
      )}
      {charges.map((c, i) => <p key={`c${i}`} className="text-stone">{c.label} ajustado{c.amount != null && <>: <span className="num">{money(c.amount)}</span></>}</p>)}
    </div>
  );
}
