"use client";

import * as React from "react";
import { Tabs as RTabs } from "radix-ui";
import { cn } from "@/lib/utils";

export function Tabs({ tabs, defaultValue, value, onValueChange, className }: {
  tabs: { value: string; label: string; content: React.ReactNode; hidden?: boolean }[]; defaultValue?: string; value?: string; onValueChange?: (v: string) => void; className?: string;
}) {
  const visible = tabs.filter((t) => !t.hidden);
  return (
    <RTabs.Root defaultValue={defaultValue ?? visible[0]?.value} value={value} onValueChange={onValueChange} className={className}>
      <RTabs.List className="mb-5 flex gap-1 overflow-x-auto border-b border-line" aria-label="Secciones">
        {visible.map((t) => (
          <RTabs.Trigger key={t.value} value={t.value}
            className="-mb-px whitespace-nowrap border-b-2 border-transparent px-3.5 py-2.5 text-sm text-stone transition hover:text-charcoal data-[state=active]:border-coffee data-[state=active]:font-medium data-[state=active]:text-coffee">
            {t.label}
          </RTabs.Trigger>
        ))}
      </RTabs.List>
      {visible.map((t) => <RTabs.Content key={t.value} value={t.value} className={cn("outline-none")}>{t.content}</RTabs.Content>)}
    </RTabs.Root>
  );
}
