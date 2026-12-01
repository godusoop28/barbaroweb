"use client";

import * as React from "react";
import Link from "next/link";
import { AuthLayout } from "@/components/layout/auth-layout";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";

export default function ForgotPasswordPage() {
  const [email, setEmail] = React.useState("");
  const [sent, setSent] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Escribe un correo válido.");
    setLoading(true);
    const res = await fetch("/api/auth/forgot-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) }).catch(() => null);
    setLoading(false);
    if (!res) return setError("No hay conexión con el servidor.");
    if (res.status === 429) return setError("Demasiadas solicitudes. Espera unos minutos.");
    setSent(true);
  };

  return (
    <AuthLayout title="Recuperar contraseña" subtitle="Te enviaremos un enlace para crear una nueva contraseña.">
      {sent ? (
        <div className="space-y-5">
          <Alert tone="success" title="Revisa tu correo">Si el correo está registrado, recibirás un enlace válido por 30 minutos.</Alert>
          <Link href="/login" className="text-sm text-taupe hover:underline">Volver a iniciar sesión</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          {error && <Alert tone="danger">{error}</Alert>}
          <Field label="Correo electrónico" htmlFor="email"><Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus /></Field>
          <Button type="submit" className="w-full" size="lg" loading={loading}>Enviar enlace</Button>
          <p className="text-center text-sm"><Link href="/login" className="text-taupe hover:underline">Volver</Link></p>
        </form>
      )}
    </AuthLayout>
  );
}
