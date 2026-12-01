"use client";

import * as React from "react";
import { AlertDialog, Dialog, DropdownMenu } from "radix-ui";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { Field, Textarea } from "./field";

export function Modal({ open, onOpenChange, title, description, children, footer, size = "md" }: {
  open: boolean; onOpenChange: (v: boolean) => void; title: string; description?: string; children: React.ReactNode; footer?: React.ReactNode; size?: "sm" | "md" | "lg" | "xl";
}) {
  const w = { sm: "max-w-md", md: "max-w-xl", lg: "max-w-3xl", xl: "max-w-5xl" }[size];
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-charcoal/40 backdrop-blur-[2px]" />
        <Dialog.Content className={cn("fixed left-1/2 top-1/2 z-50 flex max-h-[90vh] w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col rounded-2xl border border-line bg-warm shadow-2xl", w)}>
          <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
            <div>
              <Dialog.Title className="font-serif text-xl text-coffee">{title}</Dialog.Title>
              {description ? <Dialog.Description className="mt-0.5 text-[13px] text-stone">{description}</Dialog.Description> : <Dialog.Description className="sr-only">{title}</Dialog.Description>}
            </div>
            <Dialog.Close className="rounded-md p-1 text-stone hover:bg-sand/40" aria-label="Cerrar"><X className="h-5 w-5" /></Dialog.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>
          {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line px-6 py-4">{footer}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function Drawer({ open, onOpenChange, title, description, children, footer, width = "max-w-xl" }: {
  open: boolean; onOpenChange: (v: boolean) => void; title: string; description?: string; children: React.ReactNode; footer?: React.ReactNode; width?: string;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-charcoal/30" />
        <Dialog.Content className={cn("fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l border-line bg-warm shadow-2xl", width)}>
          <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
            <div>
              <Dialog.Title className="font-serif text-xl text-coffee">{title}</Dialog.Title>
              {description ? <Dialog.Description className="mt-0.5 text-[13px] text-stone">{description}</Dialog.Description> : <Dialog.Description className="sr-only">{title}</Dialog.Description>}
            </div>
            <Dialog.Close className="rounded-md p-1 text-stone hover:bg-sand/40" aria-label="Cerrar"><X className="h-5 w-5" /></Dialog.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>
          {footer && <div className="flex justify-end gap-2 border-t border-line px-6 py-4">{footer}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Confirmación antes de operaciones destructivas o sensibles. Con requireReason exige un motivo. */
export function ConfirmDialog({ open, onOpenChange, title, description, confirmLabel = "Confirmar", danger, loading, onConfirm, requireReason, reasonLabel = "Motivo" }: {
  open: boolean; onOpenChange: (v: boolean) => void; title: string; description?: React.ReactNode; confirmLabel?: string; danger?: boolean; loading?: boolean;
  onConfirm: (reason?: string) => void; requireReason?: boolean; reasonLabel?: string;
}) {
  const [reason, setReason] = React.useState("");
  React.useEffect(() => { if (!open) setReason(""); }, [open]);
  const invalid = requireReason && reason.trim().length < 5;
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-40 bg-charcoal/40" />
        <AlertDialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-line bg-warm p-6 shadow-2xl">
          <AlertDialog.Title className="font-serif text-xl text-coffee">{title}</AlertDialog.Title>
          <AlertDialog.Description asChild>
            <div className="mt-2 text-sm text-stone">{description}</div>
          </AlertDialog.Description>
          {requireReason && (
            <Field label={reasonLabel} required className="mt-4" hint="Mínimo 5 caracteres. Quedará registrado en la bitácora.">
              <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} />
            </Field>
          )}
          <div className="mt-6 flex justify-end gap-2">
            <AlertDialog.Cancel asChild><Button variant="outline">Cancelar</Button></AlertDialog.Cancel>
            <Button variant={danger ? "danger" : "primary"} loading={loading} disabled={invalid} onClick={() => onConfirm(requireReason ? reason.trim() : undefined)}>
              {confirmLabel}
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

export function Menu({ trigger, items, align = "end" }: {
  trigger: React.ReactNode; align?: "start" | "end";
  items: ({ label: string; icon?: React.ReactNode; onSelect: () => void; danger?: boolean; disabled?: boolean } | "separator")[];
}) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align={align} sideOffset={6} className="z-50 min-w-[200px] rounded-xl border border-line bg-warm p-1.5 shadow-xl">
          {items.map((it, i) => it === "separator" ? <DropdownMenu.Separator key={i} className="my-1 h-px bg-line" /> : (
            <DropdownMenu.Item key={i} disabled={it.disabled} onSelect={it.onSelect}
              className={cn("flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm outline-none data-[disabled]:opacity-40 data-[highlighted]:bg-sand/40",
                it.danger ? "text-danger" : "text-charcoal")}>
              {it.icon}{it.label}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
