import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ReceiptText } from "lucide-react";
import { canAccessAdministration } from "@/lib/auth/staff-destination";
import { getActiveProfile } from "@/lib/auth/active-profile";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { RefreshAdminSales } from "../refresh-sales";

export const metadata: Metadata = { title: "Belleezaa | Ventas" };
export const instant = false;

type SalesHistoryRow = {
  receipt_id: string;
  order_id: string;
  paid_on: string;
  amount: number;
  currency: "bolivares" | "divisas";
  attention_channel: "online" | "tienda" | null;
  seller_id: string | null;
  seller_name: string;
  seller_username: string;
};

type SellerTotal = {
  seller_id: string | null;
  seller_name: string;
  seller_username: string;
  sales_count: number;
  usd_collected: number;
  ves_collected: number;
  usd_equivalent: number;
};

type SalesHistory = {
  sales: {
    receipt_count: number;
    usd_collected: number;
    ves_collected: number;
    usd_equivalent: number;
  };
  sellers: SellerTotal[];
  rows: SalesHistoryRow[];
};

const usd = new Intl.NumberFormat("es-VE", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
const ves = new Intl.NumberFormat("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dateFormat = new Intl.DateTimeFormat("es-VE", { dateStyle: "medium", timeZone: "UTC" });
const pageSize = 25;

function isDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function salesHref(from: string, to: string, page: number) {
  const params = new URLSearchParams();
  if (from) params.set("desde", from);
  if (to) params.set("hasta", to);
  if (page > 1) params.set("pagina", String(page));
  const query = params.toString();
  return `/administracion/ventas${query ? `?${query}` : ""}`;
}

export default async function SalesHistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ desde?: string; hasta?: string; pagina?: string }>;
}) {
  const profile = await getActiveProfile();
  if (!profile || !canAccessAdministration(profile)) redirect("/administracion/login");

  const params = await searchParams;
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Caracas",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const from = typeof params.desde === "string" && isDate(params.desde) ? params.desde : today;
  const to = typeof params.hasta === "string" && isDate(params.hasta) ? params.hasta : today;
  const validRange = from <= to;
  const requestedPage = typeof params.pagina === "string" && /^\d+$/.test(params.pagina) ? Number(params.pagina) : 1;
  const page = Number.isSafeInteger(requestedPage) && requestedPage >= 1 ? requestedPage : 1;

  const supabase = await createSupabaseServerClient();
  const { data, error } = validRange
    ? await supabase.rpc("admin_sales_history", {
        p_from: from,
        p_to: to,
        p_offset: (page - 1) * pageSize,
      })
    : { data: null, error: null };
  if (error) console.error("No se pudo cargar el historial de ventas:", error.code, error.message);
  const report = data as unknown as SalesHistory | null;

  return (
    <main className="min-h-dvh bg-rose-50/30 px-4 py-6 text-slate-800 sm:px-6 lg:px-8">
      <RefreshAdminSales />
      <div className="mx-auto max-w-7xl">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-rose-100 pb-5">
          <div>
            <p className="text-xs font-semibold uppercase text-rose-700">Belleezaa · Administración</p>
            <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">Ventas</h1>
            <p className="mt-1 text-sm text-slate-600">{profile.full_name} · Historial por fecha de pago</p>
          </div>
          <Link href="/administracion" className="inline-flex min-h-11 items-center justify-center rounded-lg border border-rose-200 px-4 text-sm font-semibold text-rose-700 hover:bg-rose-50">Volver al panel</Link>
        </header>

        <form action="/administracion/ventas" method="get" className="mt-5 grid gap-3 border-b border-rose-100 pb-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto] sm:items-end">
          <label htmlFor="sales-history-from" className="text-sm font-semibold">Desde
            <input id="sales-history-from" name="desde" type="date" required value={from} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-slate-900 focus:border-rose-500 focus:ring-2 focus:ring-rose-200" />
          </label>
          <label htmlFor="sales-history-to" className="text-sm font-semibold">Hasta
            <input id="sales-history-to" name="hasta" type="date" required value={to} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-slate-900 focus:border-rose-500 focus:ring-2 focus:ring-rose-200" />
          </label>
          <button type="submit" className="min-h-11 rounded-lg bg-rose-700 px-5 text-sm font-semibold text-white hover:bg-rose-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700">Filtrar</button>
          <Link href="/administracion/ventas" className="inline-flex min-h-11 items-center justify-center rounded-lg border border-rose-200 px-4 text-sm font-semibold text-rose-700 hover:bg-rose-50">Hoy</Link>
        </form>

        {!validRange ? (
          <p role="alert" className="mt-5 border-l-4 border-amber-500 bg-amber-50 p-4 text-sm text-amber-950">La fecha Desde debe ser anterior o igual a la fecha Hasta.</p>
        ) : error || !report ? (
          <p role="alert" className="mt-5 border-l-4 border-amber-500 bg-amber-50 p-4 text-sm text-amber-950">No se pudo cargar el historial. Verifica que la migración de ventas esté aplicada y que tu perfil activo tenga rol admin.</p>
        ) : (
          <>
            <section aria-label="Totales globales" className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <article className="rounded-lg border border-rose-200 bg-white p-4"><p className="text-sm font-medium text-slate-600">Ventas en USD</p><p className="mt-2 text-2xl font-semibold tabular-nums">{usd.format(report.sales.usd_collected)}</p></article>
              <article className="rounded-lg border border-rose-200 bg-white p-4"><p className="text-sm font-medium text-slate-600">Ventas en bolívares</p><p className="mt-2 text-2xl font-semibold tabular-nums">Bs. {ves.format(report.sales.ves_collected)}</p></article>
              <article className="rounded-lg border border-slate-200 bg-white p-4"><p className="text-sm font-medium text-slate-600">Equivalente USD total</p><p className="mt-2 text-2xl font-semibold tabular-nums">{usd.format(report.sales.usd_equivalent)}</p></article>
              <article className="rounded-lg border border-slate-200 bg-white p-4"><p className="text-sm font-medium text-slate-600">Ventas registradas</p><p className="mt-2 text-2xl font-semibold tabular-nums">{report.sales.receipt_count}</p></article>
            </section>

            <section className="mt-6 overflow-hidden rounded-lg border border-rose-100 bg-white">
              <div className="border-b border-rose-100 px-4 py-4 sm:px-5"><h2 className="text-lg font-semibold">Totales por vendedor</h2></div>
              <div role="region" aria-label="Totales de ventas por vendedor" tabIndex={0} className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <caption className="sr-only">Totales de ventas agrupados por vendedor</caption>
                  <thead className="bg-rose-50 text-xs font-semibold text-slate-700"><tr><th scope="col" className="px-4 py-3">Vendedor</th><th scope="col" className="px-4 py-3 text-right">Ventas</th><th scope="col" className="px-4 py-3 text-right">USD</th><th scope="col" className="px-4 py-3 text-right">Bolívares</th><th scope="col" className="px-4 py-3 text-right">Equivalente USD</th></tr></thead>
                  <tbody>{report.sellers.map((seller) => <tr key={seller.seller_id ?? seller.seller_username} className="border-t border-slate-100"><th scope="row" className="px-4 py-3 font-medium">{seller.seller_name}<span className="mt-1 block font-mono text-xs font-normal text-slate-500">{seller.seller_username || "Usuario no disponible"}</span></th><td className="px-4 py-3 text-right tabular-nums">{seller.sales_count}</td><td className="px-4 py-3 text-right font-semibold tabular-nums">{usd.format(seller.usd_collected)}</td><td className="px-4 py-3 text-right tabular-nums">Bs. {ves.format(seller.ves_collected)}</td><td className="px-4 py-3 text-right font-semibold tabular-nums">{usd.format(seller.usd_equivalent)}</td></tr>)}</tbody>
                </table>
                {!report.sellers.length && <p className="p-5 text-sm text-slate-600">Sin ventas de vendedores en el rango seleccionado.</p>}
              </div>
            </section>

            <section className="mt-6 overflow-hidden rounded-lg border border-rose-100 bg-white">
              <div className="border-b border-rose-100 px-4 py-4 sm:px-5"><h2 className="text-lg font-semibold">Histórico de ventas</h2><p className="mt-1 text-sm text-slate-600">{dateFormat.format(new Date(`${from}T12:00:00Z`))} - {dateFormat.format(new Date(`${to}T12:00:00Z`))}</p></div>
              <div role="region" aria-label="Tabla histórica de ventas" tabIndex={0} className="overflow-x-auto">
                <table className="w-full min-w-[1120px] text-left text-sm">
                  <caption className="sr-only">Ventas registradas por fecha de pago</caption>
                  <thead className="sticky top-0 z-10 bg-rose-50 text-xs font-semibold text-slate-700"><tr><th scope="col" className="border-r border-rose-100 px-4 py-3">Fecha</th><th scope="col" className="border-r border-rose-100 px-4 py-3 text-right">Monto</th><th scope="col" className="border-r border-rose-100 px-4 py-3">Moneda</th><th scope="col" className="border-r border-rose-100 px-4 py-3">Atención</th><th scope="col" className="border-r border-rose-100 px-4 py-3">Vendedor</th><th scope="col" className="px-4 py-3">Recibo</th></tr></thead>
                  <tbody>{report.rows.map((sale) => <tr key={sale.receipt_id} className="border-t border-slate-100"><td className="border-r border-slate-100 px-4 py-3 whitespace-nowrap"><time dateTime={sale.paid_on}>{dateFormat.format(new Date(`${sale.paid_on}T12:00:00Z`))}</time></td><td className="border-r border-slate-100 px-4 py-3 text-right font-semibold tabular-nums whitespace-nowrap">{sale.currency === "bolivares" ? `Bs. ${ves.format(sale.amount)}` : usd.format(sale.amount)}</td><td className="border-r border-slate-100 px-4 py-3">{sale.currency === "bolivares" ? "Bolívares" : "USD"}</td><td className="border-r border-slate-100 px-4 py-3">{sale.attention_channel === "online" ? "Online" : sale.attention_channel === "tienda" ? "En tienda" : "Sin canal"}</td><th scope="row" className="border-r border-slate-100 px-4 py-3 font-medium">{sale.seller_name}<span className="mt-1 block font-mono text-xs font-normal text-slate-500">{sale.seller_username || "Usuario no disponible"}</span></th><td className="px-4 py-3"><Link href={`/pos/${sale.order_id}/recibo?origen=administracion&desde=${encodeURIComponent(from)}&hasta=${encodeURIComponent(to)}`} prefetch={false} className="inline-flex min-h-11 items-center gap-2 whitespace-nowrap font-semibold text-rose-700 underline hover:text-rose-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"><ReceiptText size={17} aria-hidden="true" />{sale.receipt_id.slice(0, 8).toUpperCase()}</Link></td></tr>)}</tbody>
                </table>
                {!report.rows.length && <p className="p-5 text-sm text-slate-600">No hay ventas registradas en el rango seleccionado.</p>}
              </div>
            </section>

            {validRange && (page > 1 || report.rows.length === pageSize) && <nav aria-label="Páginas del historial de ventas" className="mt-5 flex items-center gap-4 text-sm">{page > 1 && <Link href={salesHref(from, to, page - 1)} prefetch={false} className="inline-flex min-h-11 items-center font-semibold text-rose-700 underline">Anterior</Link>}<span>Página {page}</span>{report.rows.length === pageSize && <Link href={salesHref(from, to, page + 1)} prefetch={false} className="inline-flex min-h-11 items-center font-semibold text-rose-700 underline">Siguiente</Link>}</nav>}
          </>
        )}
      </div>
    </main>
  );
}
