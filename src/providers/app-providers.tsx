"use client";

import * as React from "react";
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster, toast } from "sonner";
import { ApiError } from "@/lib/api";

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [client] = React.useState(() => new QueryClient({
    queryCache: new QueryCache(),
    mutationCache: new MutationCache({
      onError: (error, _v, _c, mutation) => {
        if (mutation.options.meta?.silent) return;
        const e = error as ApiError;
        if (e.status === 401) return;
        toast.error(e.code === "CONCURRENT_MODIFICATION" ? "Información desactualizada" : "No se pudo completar", { description: e.message });
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: 20_000,
        refetchOnWindowFocus: false,
        retry: (count, error) => {
          const s = (error as ApiError).status;
          return s !== 401 && s !== 403 && s !== 404 && s !== 422 && count < 2;
        },
      },
    },
  }));
  return (
    <QueryClientProvider client={client}>
      {children}
      <Toaster position="top-right" richColors closeButton toastOptions={{ style: { fontFamily: "var(--font-inter)" } }} />
    </QueryClientProvider>
  );
}

declare module "@tanstack/react-query" {
  interface Register {
    mutationMeta: { silent?: boolean };
  }
}
