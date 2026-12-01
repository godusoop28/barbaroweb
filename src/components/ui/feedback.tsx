import * as React from "react";
import { AlertTriangle, Inbox, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Tone } from "@/lib/labels";
import { Button } from "./button";

const toneClass: Record<Tone, string> = {
  neutral: "bg-ivory text-stone border-line",
  success: "bg-success-soft text-success border-success/20",
  warning: "bg-warning-soft text-warning border-warning/20",
  danger: "bg-danger-soft text-danger border-danger/20",
  info: "bg-info-soft text-info border-info/20",
  accent: "bg-sand/50 text-coffee border-sand",
};
const dotClass: Record<Tone, string> = {
  neutral: "bg-stone", success: "bg-success", warning: "bg-warning", danger: "bg-danger", info: "bg-info", accent: "bg-taupe",
};

/** Insignia de estado con punto + texto (no depende sólo del color). */
export function StatusBadge({ label, tone = "neutral", className }: { label: string; tone?: Tone; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium", toneClass[tone], className)}>
      <span className={cn("h-1.5 w-1.5 rounded-full", dotClass[tone])} aria-hidden />
      {label}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton rounded-md", className)} aria-hidden />;
}

export function LoadingSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-3 p-5" role="status" aria-label="Cargando">
      {Array.from({ length: rows }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
    </div>
  );
}

export function EmptyState({ title, description, action, icon }: { title: string; description?: string; action?: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-sand/40 text-taupe">{icon ?? <Inbox className="h-5 w-5" />}</div>
      <h3 className="font-serif text-xl text-coffee">{title}</h3>
      {description && <p className="mt-1 max-w-md text-sm text-stone">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center" role="alert">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-danger-soft text-danger"><AlertTriangle className="h-5 w-5" /></div>
      <p className="max-w-md text-sm text-charcoal">{message ?? "No fue posible cargar la información."}</p>
      {onRetry && <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}><RotateCcw className="h-4 w-4" />Reintentar</Button>}
    </div>
  );
}

export function Alert({ tone = "warning", title, children, className }: { tone?: Tone; title?: string; children?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-lg border px-4 py-3 text-sm", toneClass[tone], className)} role={tone === "danger" ? "alert" : "status"}>
      {title && <p className="font-medium">{title}</p>}
      {children && <div className={cn(title && "mt-1", "text-[13px] leading-relaxed")}>{children}</div>}
    </div>
  );
}

export function Card({ className, children, title, description, actions }: { className?: string; children: React.ReactNode; title?: string; description?: string; actions?: React.ReactNode }) {
  return (
    <section className={cn("card", className)}>
      {(title || actions) && (
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            {title && <h2 className="font-serif text-lg text-coffee">{title}</h2>}
            {description && <p className="mt-0.5 text-[13px] text-stone">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

export function KeyValue({ label, value, className }: { label: string; value: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <dt className="text-xs text-stone">{label}</dt>
      <dd className="mt-0.5 text-sm text-charcoal">{value ?? "—"}</dd>
    </div>
  );
}
