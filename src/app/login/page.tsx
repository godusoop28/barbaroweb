"use client";

import * as React from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AuthLayout } from "@/components/layout/auth-layout";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";

const schema = z.object({
  email: z.string().trim().min(1, "Escribe tu correo.").email("Correo no válido."),
  password: z.string().min(1, "Escribe tu contraseña."),
});
type Form = z.infer<typeof schema>;

function safeNext(): string {
  if (typeof window === "undefined") return "/dashboard";
  const n = new URLSearchParams(window.location.search).get("next");
  return n && n.startsWith("/") && !n.startsWith("//") ? n : "/dashboard";
}

export default function LoginPage() {
  const [error, setError] = React.useState<string | null>(null);
  const [quick, setQuick] = React.useState<boolean | null>(null);
  const [entering, setEntering] = React.useState(false);
  React.useEffect(() => {
    fetch("/api/auth/quick-access").then((r) => r.json()).then((d) => setQuick(!!d.enabled)).catch(() => setQuick(false));
  }, []);
  const quickEnter = async () => {
    setError(null);
    setEntering(true);
    const res = await fetch("/api/auth/quick-access", { method: "POST" }).catch(() => null);
    if (!res || !res.ok) {
      setEntering(false);
      const data = res ? await res.json().catch(() => ({})) : {};
      return setError((data as { detail?: string }).detail ?? "No hay conexión con el servidor. Intenta de nuevo.");
    }
    window.location.assign(safeNext());
  };
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Form>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: Form) => {
    setError(null);
    const res = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(values) }).catch(() => null);
    if (!res) return setError("No hay conexión con el servidor. Intenta de nuevo.");
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      return setError(data.detail ?? "No fue posible iniciar sesión.");
    }
    window.location.assign(safeNext());
  };

  if (quick === null) {
    return (
      <AuthLayout title="Bienvenida" subtitle="Conectando con el servidor…">
        <p className="text-center text-sm text-stone">Si el servidor estuvo inactivo puede tardar hasta un minuto.</p>
      </AuthLayout>
    );
  }

  if (quick) {
    return (
      <AuthLayout title="Bienvenida" subtitle="Acceso directo al sistema administrativo.">
        <div className="space-y-4">
          {error && <Alert tone="danger">{error}</Alert>}
          <Button className="w-full" size="lg" loading={entering} onClick={quickEnter}>Entrar como administrador</Button>
          <p className="text-center text-xs text-stone">Acceso temporal sin contraseña habilitado por la administración.</p>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Iniciar sesión" subtitle="Ingresa con el correo que te asignó la administración.">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {error && <Alert tone="danger">{error}</Alert>}
        <Field label="Correo electrónico" error={errors.email?.message} htmlFor="email">
          <Input id="email" type="email" autoComplete="username" autoFocus invalid={!!errors.email} {...register("email")} />
        </Field>
        <Field label="Contraseña" error={errors.password?.message} htmlFor="password">
          <Input id="password" type="password" autoComplete="current-password" invalid={!!errors.password} {...register("password")} />
        </Field>
        <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>Entrar</Button>
        <p className="text-center text-sm">
          <Link href="/recuperar-contrasena" className="text-taupe underline-offset-4 hover:underline">¿Olvidaste tu contraseña?</Link>
        </p>
      </form>
    </AuthLayout>
  );
}
