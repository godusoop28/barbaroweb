"use client";

import * as React from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { money } from "@/lib/format";

/** Paleta categórica validada (CVD ΔE ≥ 10, contraste ≥ 3:1 sobre blanco). Orden fijo; nunca se cicla. */
export const SERIES = ["#B8733F", "#2F6DAE", "#5E9A3A", "#9A4F9A"];

const axis = { stroke: "#77736D", fontSize: 11, tickLine: false, axisLine: false } as const;

function compactMoney(v: number) {
  if (Math.abs(v) >= 1_000_000) return `$${(v / 1_000_000).toFixed(1)} M`;
  if (Math.abs(v) >= 1_000) return `$${Math.round(v / 1_000)} mil`;
  return `$${v}`;
}

function TooltipBox({ active, payload, label, isMoney }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string; isMoney?: boolean }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-line bg-white px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-medium text-charcoal">{label}</p>
      {payload.map((p) => (
        <p key={p.name} className="flex items-center gap-2 text-charcoal">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color }} aria-hidden />
          <span className="text-stone">{p.name}:</span> <span className="num font-medium">{isMoney ? money(p.value) : p.value}</span>
        </p>
      ))}
    </div>
  );
}

export type SeriesDef = { key: string; name: string };

/** Barras agrupadas (una sola escala). Leyenda + tooltip + tabla accesible. */
export function GroupedBars({ data, xKey, series, isMoney = true, height = 260, layout = "horizontal" }: {
  data: Record<string, string | number | null | undefined>[]; xKey: string; series: SeriesDef[]; isMoney?: boolean; height?: number; layout?: "horizontal" | "vertical";
}) {
  const vertical = layout === "vertical";
  return (
    <div>
      <div style={{ height }} role="img" aria-label={`Gráfico: ${series.map((s) => s.name).join(", ")}`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout={vertical ? "vertical" : "horizontal"} margin={{ top: 8, right: 12, left: vertical ? 8 : 0, bottom: 0 }} barGap={2} barCategoryGap="28%">
            <CartesianGrid stroke="#EEE8E0" vertical={vertical} horizontal={!vertical} />
            {vertical ? (
              <>
                <XAxis type="number" {...axis} tickFormatter={(v) => (isMoney ? compactMoney(v) : String(v))} allowDecimals={false} />
                <YAxis type="category" dataKey={xKey} {...axis} width={150} />
              </>
            ) : (
              <>
                <XAxis dataKey={xKey} {...axis} />
                <YAxis {...axis} width={78} tickFormatter={(v) => (isMoney ? compactMoney(v) : String(v))} allowDecimals={false} />
              </>
            )}
            <Tooltip cursor={{ fill: "rgba(217,205,190,0.35)" }} content={<TooltipBox isMoney={isMoney} />} />
            {series.length > 1 && <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, color: "#242321" }} />}
            {series.map((s, i) => (
              <Bar key={s.key} dataKey={s.key} name={s.name} fill={SERIES[i]} radius={vertical ? [0, 4, 4, 0] : [4, 4, 0, 0]} maxBarSize={vertical ? 18 : 26}
                stroke="#FCFAF7" strokeWidth={1} isAnimationActive={false} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-2 text-xs text-stone">
        <summary className="cursor-pointer select-none hover:text-charcoal">Ver como tabla</summary>
        <table className="mt-2 w-full text-left">
          <thead><tr><th className="py-1 pr-3 font-medium">Periodo</th>{series.map((s) => <th key={s.key} className="py-1 pr-3 text-right font-medium">{s.name}</th>)}</tr></thead>
          <tbody>
            {data.map((d, i) => (
              <tr key={i} className="border-t border-line">
                <td className="py-1 pr-3">{String(d[xKey])}</td>
                {series.map((s) => <td key={s.key} className="num py-1 pr-3 text-right">{isMoney ? money(d[s.key] as number) : String(d[s.key] ?? "—")}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
