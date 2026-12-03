# barbaroweb — Frontend del sistema administrativo de Barbaro Interiorismo

Aplicación interna (Next.js 16 · React 19 · TypeScript estricto · Tailwind CSS 4 · TanStack Query/Table · React Hook Form + Zod · Recharts).
Consume exclusivamente la API Spring Boot [`barbaroapi`](https://github.com/godusoop28/barbaroapi); no accede a la base de datos.

## Arquitectura de sesión (resumen)

- El navegador sólo habla con el **mismo origen**. Los Route Handlers de Next (`/api/auth/*`, `/api/proxy/*`) reenvían a `API_BASE_URL/api/v1/...`.
- Tokens en **cookies HttpOnly** (`bar_at` acceso, `bar_rt` renovación con `path=/api/auth`). Nunca en `localStorage`.
- Mutaciones protegidas con **CSRF de doble envío** (`bar_csrf` + cabecera `X-CSRF-Token`) y validación de `Origin`.
- El proxy sólo permite recursos de una lista blanca y nunca reenvía a URLs arbitrarias. Respuestas con `Cache-Control: no-store`.
- `src/proxy.ts` (antes *middleware*) redirige a `/login` si no hay sesión; la autorización real siempre la hace la API.

## Desarrollo local

```bash
cp .env.example .env.local     # API_BASE_URL=http://localhost:8080
npm install
npm run dev                    # http://localhost:3000
```

Requiere la API en ejecución (ver README de barbaroapi). Usuario demo (sólo perfil dev de la API): `admin@barbaro.local` / `Barbaro2026`.

| Script | Uso |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` / `npm start` | Build y ejecución de producción |
| `npm run typecheck` | Verificación de tipos |
| `npm run lint` | ESLint |
| `npm run test:e2e` | Pruebas Playwright (requiere API + front en ejecución) |
| `npm run gen:api` | Regenera `src/types/openapi.ts` desde `/v3/api-docs` |

## Despliegue en Vercel

1. Importa este repositorio en Vercel (framework: Next.js, sin cambios de build).
2. Variables de entorno (Production y Preview):
   - `API_BASE_URL` = URL pública HTTPS de la API en Render (ej. `https://barbaroapi.onrender.com`). **Sin** `NEXT_PUBLIC_`.
   - `NEXT_PUBLIC_APP_NAME` = `Barbaro Interiorismo`
   - `NEXT_PUBLIC_APP_URL` = dominio asignado por Vercel.
3. En la API (Render) configura `FRONTEND_URL` y `ALLOWED_ORIGINS` con el dominio de Vercel.

En producción `API_BASE_URL` no puede apuntar a `localhost` (la aplicación lo rechaza). Más detalles en `docs/DESPLIEGUE_VERCEL.md` del proyecto.
