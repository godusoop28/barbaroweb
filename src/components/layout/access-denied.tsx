"use client";

import Link from "next/link";
import { ShieldX } from "lucide-react";
import { Button } from "@/components/ui/button";

export function AccessDenied() {
  return (
    <div className="card mx-auto mt-10 max-w-lg px-8 py-12 text-center">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-danger-soft text-danger"><ShieldX className="h-6 w-6" /></div>
      <h1 className="font-serif text-2xl text-coffee">Acceso denegado</h1>
      <p className="mt-2 text-sm text-stone">Tu usuario no tiene permiso para ver esta sección. Si lo necesitas, pide a un administrador que actualice tu rol.</p>
      <Link href="/dashboard"><Button variant="outline" className="mt-6">Ir al inicio</Button></Link>
    </div>
  );
}
