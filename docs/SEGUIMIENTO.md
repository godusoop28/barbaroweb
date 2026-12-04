# Seguimiento del desarrollo

Última actualización: 3 dic 2026.

## Segunda iteración (3 dic 2026)
- Productos identificados por código, con checklist de materiales (`product_materials`), tiempo de fabricación (valor, máximo y unidad) y medidas largo/ancho/alto/diámetro.
- Medidas personalizadas por regla de tres: método A (proporcional) o B (por componentes); costo de referencia de materiales **o** del proveedor, nunca ambos.
- Materiales con precio pendiente (nunca $0), 10 tipos, unidades PZA/ML/M2/JGO/SRV; una regla por material con base explícita.
- Cotizaciones con IVA por interruptor, sin flete manual, alta rápida de cliente (sólo WhatsApp), CONVERTIR EN PEDIDO idempotente → VER PEDIDO, opciones de PDF con vista previa.
- PDF de cotización y de pedido separados, con lista blanca de campos (nunca costos).
- Pagos: 2 indicadores, filtro por cliente, historial con acumulado, REGISTRAR ABONO, sin sobrepagos, correcciones sólo por anulación.
- Retirados: características/variantes e importación. Migración única nueva: V9.
- Evidencia: API 64 pruebas (incluye 20 del motor y casos de regla de tres); web: typecheck, lint, build y 18 pruebas E2E contra la API local con datos de demostración.

| Etapa | Estado | Evidencia |
|---|---|---|
| 1. Fundamentos (proyectos, PostgreSQL, Flyway, seguridad, login, usuarios/permisos, sistema visual, navegación) | ✅ | Migraciones V1–V8; `SecurityIntegrationTest`; E2E de autenticación |
| 2. Catálogo (categorías, productos, fotos, materiales, atributos, variantes, códigos) | ✅ | Pantallas y API; variantes bajo demanda; búsqueda por código |
| 3. Motor de precios (reglas, consumos, incrementos, márgenes, configurador, desglose) | ✅ | 36 pruebas unitarias; configurador con precio en vivo |
| 4. Operación comercial (clientes, proveedores, cotizaciones, PDF, historial, revisiones) | ✅ | `QuotationFlowIntegrationTest`; E2E flujo comercial |
| 5. Pedidos y pagos (conversión, estados, anticipos, abonos, liquidaciones, saldos, proveedores) | ✅ | `PaymentsIntegrationTest` (incl. concurrencia) |
| 6. Administración (dashboard, importaciones, configuración, auditoría) | ✅ | Pantallas conectadas a datos reales |
| 7. Producción (pruebas, Docker, Render, Vercel, documentación, builds) | ✅ con notas | Builds OK; Docker no disponible localmente; blueprint en plan gratuito |

## Pendientes técnicos / mejoras sugeridas
- Afinar el diseño del PDF con el documento de referencia original de Barbaro cuando esté disponible.
- Configurar Cloudinary y SMTP en Render.
- Migrar a planes de pago de Render antes de operar con datos reales (la base gratuita vence y no tiene respaldos).
- Pruebas de carga no realizadas (volumen esperado bajo).

## Repositorios
- API: https://github.com/godusoop28/barbaroapi
- Web: https://github.com/godusoop28/barbaroweb

## Carga inicial de datos reales del catálogo (3 dic 2026)

- Pestaña **Catálogo** en el detalle del producto: ficha de origen (página, código original, texto), precios publicados
  como referencia sin IVA (con estado; los ambiguos aparecen «Por confirmar»), materiales mencionados y datos pendientes.
- Sin costos configurados se muestra «PENDIENTE DE CONFIGURACIÓN DE COSTOS» (lista y detalle) y los costos aparecen
  como «Pendiente», nunca $0.
- Pruebas E2E de catálogo ajustadas para buscar por código (con el catálogo cargado hay varias páginas de productos).
- 3 dic 2026: primera tanda del catálogo cargada en Render (98 productos, sin fotografías); visible en Productos y en la pestaña «Catálogo».
- 4 dic 2026: en Editar → Materiales, la madera y la carpintería se capturan con «Precio del carpintero» por mueble
  (sin cantidad). El detalle muestra «Precio del carpintero por mueble» y, si falta, «Falta precio del carpintero».
- 4 dic 2026: método de costo (automático / manual / mixto) y método de precio (automático / establecido) independientes.
  Ficha del producto con «Presupuestos y costos de fabricación» (varios proveedores), participación de cada material
  (calcular, importe por mueble, incluido en un presupuesto, informativo), flete y embalaje combinados, precio sugerido
  vs. precio de venta y resumen económico. Filtros por método y configuración en Productos; pestaña «Presupuestos en
  productos» en Proveedores; personalización de partidas en cotizaciones (tela, consumo, presupuestos, precio especial).
