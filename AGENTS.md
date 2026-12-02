<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

- **Ventas administrativas:** `/administracion/ventas` presenta el historial de recibos por fecha de pago, totales globales por USD y bolívares y totales por vendedor. Usa la migración `20261202130000_admin_sales_history.sql`; debe ejecutarse manualmente en Supabase antes del despliegue.
- **Cierre de caja:** `/pos/transacciones` permite procesar el cierre diario individual de cada usuario de caja y `/pos/cierre-caja` muestra su historial. Usa `20261202140000_pos_individual_cash_closure.sql`; debe ejecutarse manualmente una sola vez en Supabase. El cierre conserva un snapshot de los movimientos y diferencia entre montos esperados y contados por moneda.
