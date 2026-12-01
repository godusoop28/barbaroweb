"use client";

import * as React from "react";
import Link from "next/link";
import { AuthLayout } from "@/components/layout/auth-layout";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";

export default function ResetPasswordPage() {
  const [token, setToken] = React.useState<string | null>(null);
  const [password, setPassword] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    setToken(new URLSearchParams(window.location.search).get("token"));
    // Quita el token de la barra de direcciones y del historial
    window.history.replaceState(null, "", "/restablecer-contrasena");
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 10 || !/[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(password) || !/\d/.test(password)) return setError("Usa al menos 10 caracteres con letras y números.");
    if (password !== confirm) return setError("Las contraseñas no coinciden.");
    setLoading(true);
    const res = await fetch("/api/auth/reset-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, newPassword: password }) }).catch(() => null);
    setLoading(false);
    if (!res) return setError("No hay conexión con el servidor.");
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      return setError(d.detail ?? "No fue posible restablecer la contraseña.");
    }
    setDone(true);
  };

  return (
    <AuthLayout title="Nueva contraseña" subtitle="Crea una contraseña segura que sólo tú conozcas.">
      {done ? (
        <div className="space-y-5">
          <Alert tone="success" title="Contraseña actualizada">Ya puedes iniciar sesión con tu nueva contraseña.</Alert>
          <Link href="/login"><Button className="w-full">Iniciar sesión</Button></Link>
        </div>
      ) : token === null ? null : !token ? (
        <Alert tone="danger" title="Enlace no válido">Solicita un nuevo enlace desde «¿Olvidaste tu contraseña?».</Alert>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          {error && <Alert tone="danger">{error}</Alert>}
          <Field label="Nueva contraseña" hint="Mínimo 10 caracteres, con letras y números." htmlFor="p1">
            <Input id="p1" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <Field label="Confirmar contraseña" htmlFor="p2"><Input id="p2" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></Field>
          <Button type="submit" className="w-full" size="lg" loading={loading}>Guardar contraseña</Button>
        </form>
      )}
    </AuthLayout>
  );
}
