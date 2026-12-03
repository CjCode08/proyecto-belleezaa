<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

- **Portada:** `/inicio` usa un hero responsive inspirado en la referencia, sin imágenes de prendas ni monograma; conserva tema claro/oscuro, navegación con enlaces limpios y barra de confianza comercial.
- **Pie público:** `/inicio` y `/catalogo` comparten `SiteFooterLegal` con copyright, RIF de BOUTIQUE CHICAS INTIMAS, C.A. y crédito «Powered by Promark» enlazado a Instagram.
- **Checkout comercial:** permite efectivo en divisas para retiro o delivery, no para envío nacional. Para delivery exige el billete o combinación y lo conserva en WhatsApp. Migración pendiente: `20261203130000_checkout_delivery_cash_tender.sql`; ejecutar una sola vez antes del despliegue.
- **Ventas administrativas:** `/administracion/ventas` presenta el historial de recibos por fecha de pago, totales globales por USD y bolívares y totales por vendedor. Usa la migración `20261202130000_admin_sales_history.sql`; debe ejecutarse manualmente en Supabase antes del despliegue.
- **Cierre de caja:** `/pos/transacciones` permite procesar el cierre diario individual de cada usuario de caja y `/pos/cierre-caja` muestra su historial. Usa `20261202140000_pos_individual_cash_closure.sql`; debe ejecutarse manualmente una sola vez en Supabase. El cierre conserva un snapshot de los movimientos y diferencia entre montos esperados y contados por moneda.
- **Cierre de caja:** permite seleccionar una fecha anterior y, si el usuario es admin, la caja a cerrar. Si hay diferencia exige comentario obligatorio y lo conserva en el historial.
- **Ventas:** `/administracion/ventas` usa un filtro de fechas cliente que conserva Desde/Hasta y valida que el rango sea válido antes de navegar.
- **Transacciones POS:** `/pos/transacciones` incorpora filtro por vendedor, aplicado a movimientos y totales. Usa `20261202150000_pos_transaction_seller_filter.sql`; debe ejecutarse una sola vez en Supabase.
- **Transacciones POS:** incorpora filtro por usuario de caja en `20261202160000_pos_transaction_cashier_filter.sql`; combina vendedor y cajero en movimientos y totales.
- **Checkout comercial:** el mensaje de WhatsApp usa un correlativo corto, expresa que el cliente solicita el pedido y reserva las condiciones de entrega para la respuesta del vendedor. En divisas solo muestra USD; el equivalente en bolívares y la tasa aparecen únicamente al pagar en bolívares.
- **Vendedores Online:** las órdenes con atención Online solicitan teléfono, entrega, pago, estado, municipio y dirección. Delivery se limita a Carabobo y ofrece envío gratis sobre $10 en San Diego, Naguanagua y Valencia. La migración `20261203140000_sellers_online_order_details.sql` debe ejecutarse manualmente una sola vez antes de publicar.
- **Resumen de Vendedores Online:** al crear la orden se abre un diálogo tipo recibo con cliente, productos, costo de entrega y total general; desde Creadas se puede reabrir, copiar con confirmación o imprimir/guardar como PDF. La migración `20261203170000_sellers_order_shipping_cost.sql` se ejecuta una sola vez después de `20261203140000_sellers_online_order_details.sql`.
