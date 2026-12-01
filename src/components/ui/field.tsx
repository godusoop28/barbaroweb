import * as React from "react";
import { cn } from "@/lib/utils";

export function Field({ label, error, hint, required, children, className, htmlFor }: {
  label?: string; error?: string; hint?: string; required?: boolean; children: React.ReactNode; className?: string; htmlFor?: string;
}) {
  // Asocia la etiqueta con el control (accesibilidad y lectores de pantalla)
  const autoId = React.useId();
  const id = htmlFor ?? autoId;
  const msgId = `${id}-msg`;
  let control = children;
  if (React.isValidElement(children)) {
    const el = children as React.ReactElement<{ id?: string; "aria-describedby"?: string }>;
    control = React.cloneElement(el, { id: el.props.id ?? id, "aria-describedby": error || hint ? msgId : undefined });
  }
  return (
    <div className={cn("min-w-0", className)}>
      {label && (
        <label className="label" htmlFor={React.isValidElement(children) ? ((children as React.ReactElement<{ id?: string }>).props.id ?? id) : htmlFor}>
          {label} {required && <span className="text-danger" aria-hidden>*</span>}
        </label>
      )}
      {control}
      {error ? <p id={msgId} className="mt-1 text-xs text-danger" role="alert">{error}</p> : hint ? <p id={msgId} className="mt-1 text-xs text-stone">{hint}</p> : null}
    </div>
  );
}

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(
  function Input({ className, invalid, ...props }, ref) {
    return <input ref={ref} aria-invalid={invalid || undefined} className={cn("field", invalid && "border-danger focus:ring-danger-soft", className)} {...props} />;
  });

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }>(
  function Textarea({ className, invalid, ...props }, ref) {
    return <textarea ref={ref} aria-invalid={invalid || undefined} className={cn("field", invalid && "border-danger", className)} {...props} />;
  });

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }>(
  function Select({ className, invalid, children, ...props }, ref) {
    return (
      <select ref={ref} aria-invalid={invalid || undefined} className={cn("field appearance-none bg-[length:16px] bg-[right_10px_center] bg-no-repeat pr-9", invalid && "border-danger", className)}
        style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2377736D' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }}
        {...props}>
        {children}
      </select>
    );
  });

/** Entrada de moneda MXN con prefijo $ (valor numérico). */
export const CurrencyInput = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(
  function CurrencyInput({ className, invalid, ...props }, ref) {
    return (
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-stone">$</span>
        <input ref={ref} type="number" step="0.01" min="0" inputMode="decimal" aria-invalid={invalid || undefined}
          className={cn("field num pl-7", invalid && "border-danger", className)} {...props} />
      </div>
    );
  });

export const PercentageInput = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(
  function PercentageInput({ className, invalid, ...props }, ref) {
    return (
      <div className="relative">
        <input ref={ref} type="number" step="0.01" min="0" inputMode="decimal" aria-invalid={invalid || undefined}
          className={cn("field num pr-8", invalid && "border-danger", className)} {...props} />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-stone">%</span>
      </div>
    );
  });

export function Checkbox({ label, description, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { label: string; description?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 text-sm">
      <input type="checkbox" className="mt-0.5 h-4 w-4 rounded border-line accent-[#402622]" {...props} />
      <span>
        <span className="text-charcoal">{label}</span>
        {description && <span className="block text-xs text-stone">{description}</span>}
      </span>
    </label>
  );
}
