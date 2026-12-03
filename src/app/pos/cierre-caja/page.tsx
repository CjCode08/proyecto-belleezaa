import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Search, X } from "lucide-react";
import { logoutPos } from "@/app/login/actions";
import { requirePosProfile } from "@/lib/auth/pos-access";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parsePosFilters } from "@/lib/pos/filters";
import { posMethods, posMoney, type PosCurrency } from "@/lib/pos/order";
import { DateCurrencyFilters } from "../date-currency-filters";
import { PosNavigation } from "../navigation";

export const metadata: Metadata = { title: "Belleezaa | Cierre de caja" };
export const instant = false;

const amountFormat = new Intl.NumberFormat("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dateFormat = new Intl.DateTimeFormat("es-VE", { dateStyle: "long", timeZone: "UTC" });
const dateTimeFormat = new Intl.DateTimeFormat("es-VE", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Caracas" });

export default async function CashClosuresPage({
  searchParams,
}: {
  searchParams: Promise<{ desde?: string | string[]; hasta?: string | string[]; pagina?: string | string[]; cierre?: string | string[] }>;
}) {
  await connection();
  const profile = await requirePosProfile();
  const params = await searchParams;
  const filters = parsePosFilters({ desde: params.desde, hasta: params.hasta });
  const requestedPage = typeof params.pagina === "string" && /^\d+$/.test(params.pagina) ? Number(params.pagina) : 1;
  const page = Number.isSafeInteger(requestedPage) && requestedPage >= 1 ? requestedPage : 1;
  const selectedClosure = typeof params.cierre === "string" ? params.cierre : "";
  const client = await createSupabaseServerClient("pos");
  const result = filters.valid
    ? await client.rpc("pos_list_cash_closures", { p_from: filters.from || null, p_to: filters.to || null, p_offset: (page - 1) * 25 })
    : null;
  const detailResult = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(selectedClosure)
    ? await client.rpc("pos_get_cash_closure", { p_closure: selectedClosure })
    : null;
  const closures = Array.isArray(result?.data) ? result!.data as unknown as Array<{
    id: string;
    closure_date: string;
    status: "exacto" | "diferencia";
    ves_expected: number;
    usd_expected: number;
    ves_declared: number;
    usd_declared: number;
    ves_difference: number;
    usd_difference: number;
    comment: string;
    created_at: string;
    cashier_name: string;
    cashier_username: string;
  }> : [];
  const detail = detailResult?.data && typeof detailResult.data === "object" && !Array.isArray(detailResult.data)
    ? detailResult.data as {
        id: string;
        closure_date: string;
        status: "exacto" | "diferencia";
        ves_expected: number;
        usd_expected: number;
        ves_declared: number;
        usd_declared: number;
        ves_difference: number;
        usd_difference: number;
        comment: string;
        created_at: string;
        cashier_name: string;
        cashier_username: string;
        movements: Array<{
          movement_type: "ingreso" | "vuelto";
          receipt_id: string;
          order_id: string;
          paid_on: string;
          currency: PosCurrency;
          method: string;
          amount: number;
          reference: string | null;
          comment: string | null;
          cashier_name: string | null;
          cashier_username: string | null;
          advisor_name: string | null;
          advisor_username: string | null;
          registered_at: string;
        }>;
      }
    : null;
  const missingMigration = result?.error?.code === "PGRST202" || result?.error?.code === "42883";

  const historyHref = (targetPage: number) => {
    const params = new URLSearchParams();
    if (filters.from) params.set("desde", filters.from);
    if (filters.to) params.set("hasta", filters.to);
    if (targetPage > 1) params.set("pagina", String(targetPage));
    const query = params.toString();
    return query ? `/pos/cierre-caja?${query}` : "/pos/cierre-caja";
  };
  const closeDetailHref = historyHref(page);

  return (
    <main className="cash-closure-page min-h-dvh bg-rose-50/30 px-4 py-6 text-slate-800 dark:text-slate-100 sm:px-6">
      <div className="mx-auto max-w-7xl">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-rose-100 pb-5">
          <div className="flex items-center gap-3"><Image src="/faviconBelleezaa.png" alt="Belleezaa" width={36} height={36} /><div><h1 className="text-2xl font-semibold">Punto de venta</h1><p className="text-sm text-slate-600">{profile.full_name}</p></div></div>
          <form action={logoutPos}><button className="min-h-11 rounded-xl border border-rose-200 px-4 text-sm text-rose-700 hover:bg-rose-50">Cerrar sesión</button></form>
        </header>
        <div className="mt-5"><PosNavigation active="closures" /></div>
        <div className="mt-6"><h2 className="text-xl font-semibold">Cierre de caja</h2><p className="mt-1 text-sm text-slate-600">Historial individual de movimientos cerrados por cada usuario de caja.</p></div>

        <form action="/pos/cierre-caja" method="get" className="my-5 flex flex-wrap items-end gap-3">
          <DateCurrencyFilters from={filters.from} to={filters.to} currency="" hideCurrency />
          <button type="submit" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 text-sm font-semibold text-white hover:bg-rose-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"><Search size={17} aria-hidden="true" /> Filtrar</button>
          {(filters.from || filters.to) && <Link href="/pos/cierre-caja" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-rose-200 px-4 text-sm font-semibold text-rose-700 hover:bg-rose-50">Limpiar</Link>}
        </form>

        {missingMigration && <p role="alert" className="mb-4 text-sm text-red-700">Falta aplicar la migración de cierre de caja en Supabase.</p>}
        {!filters.valid && <p role="alert" className="text-sm text-red-700">Revisa las fechas: Desde debe ser anterior o igual a Hasta.</p>}

        {detail && (
          <section aria-labelledby="closure-detail-title" className="cash-closure-detail mb-6 rounded-2xl border border-rose-100 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div><p className="text-xs font-semibold uppercase tracking-wide text-rose-700">Detalle del cierre</p><h3 id="closure-detail-title" className="mt-1 text-xl font-semibold text-slate-900">{dateFormat.format(new Date(`${detail.closure_date}T12:00:00Z`))}</h3><p className="mt-1 text-sm text-slate-600">{detail.cashier_name} · {detail.cashier_username}</p></div>
              <div className="flex items-center gap-2">
                <span className={`inline-flex min-h-8 items-center rounded-full px-3 text-sm font-semibold ${detail.status === "exacto" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>{detail.status === "exacto" ? "Exacto" : "Con diferencia"}</span>
                <Link href={closeDetailHref} prefetch={false} aria-label="Cerrar detalle del cierre" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-rose-200 px-3 text-sm font-semibold text-rose-700 hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"><X size={18} aria-hidden="true" /> Cerrar detalle</Link>
              </div>
            </div>
            <dl className="mt-5 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-rose-100 p-4"><dt className="font-semibold text-slate-900">Bolívares</dt><dd className="mt-2 grid grid-cols-3 gap-2 text-sm text-slate-900"><span><b className="block text-xs text-slate-600">Esperado</b>Bs. {amountFormat.format(detail.ves_expected)}</span><span><b className="block text-xs text-slate-600">Contado</b>Bs. {amountFormat.format(detail.ves_declared)}</span><span><b className="block text-xs text-slate-600">Diferencia</b>Bs. {amountFormat.format(detail.ves_difference)}</span></dd></div>
              <div className="rounded-xl border border-rose-100 p-4"><dt className="font-semibold text-slate-900">Divisas</dt><dd className="mt-2 grid grid-cols-3 gap-2 text-sm text-slate-900"><span><b className="block text-xs text-slate-600">Esperado</b>{posMoney(detail.usd_expected, "divisas")}</span><span><b className="block text-xs text-slate-600">Contado</b>{posMoney(detail.usd_declared, "divisas")}</span><span><b className="block text-xs text-slate-600">Diferencia</b>{posMoney(detail.usd_difference, "divisas")}</span></dd></div>
            </dl>
            {detail.comment && <p className="mt-4 whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-sm">{detail.comment}</p>}
            <p className="mt-3 text-xs text-slate-600">Procesado el {dateTimeFormat.format(new Date(detail.created_at))}</p>

            <div role="region" aria-label="Movimientos incluidos en el cierre" tabIndex={0} className="cash-closure-table mt-5 overflow-x-auto rounded-lg border border-rose-100 bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600">
              <table className="w-full min-w-[900px] border-collapse text-left text-sm"><caption className="sr-only">Movimientos snapshot incluidos en el cierre</caption>
                <thead className="bg-rose-50 text-xs font-semibold text-slate-700"><tr><th scope="col" className="border-b border-r border-rose-100 px-3 py-3">Movimiento</th><th scope="col" className="border-b border-r border-rose-100 px-3 py-3">Fecha</th><th scope="col" className="border-b border-r border-rose-100 px-3 py-3">Moneda</th><th scope="col" className="border-b border-r border-rose-100 px-3 py-3">Forma de pago</th><th scope="col" className="border-b border-r border-rose-100 px-3 py-3 text-right">Monto</th><th scope="col" className="border-b border-r border-rose-100 px-3 py-3">Referencia</th><th scope="col" className="border-b border-rose-100 px-3 py-3">Comentarios</th></tr></thead>
                <tbody>{detail.movements.map((movement) => {
                  const currency: PosCurrency = movement.currency === "bolivares" ? "bolivares" : "divisas";
                  const method = posMethods[currency].find((option) => option.value === movement.method)?.label ?? movement.method;
                  return <tr key={`${movement.receipt_id}:${movement.movement_type}`}><td className="border-b border-r border-rose-100 px-3 py-3 font-medium">{movement.movement_type === "vuelto" ? "Salida · vuelto" : "Ingreso"}</td><td className="border-b border-r border-rose-100 px-3 py-3">{movement.paid_on}</td><td className="border-b border-r border-rose-100 px-3 py-3">{currency === "bolivares" ? "Bolívares" : "Divisas"}</td><td className="border-b border-r border-rose-100 px-3 py-3">{method}</td><td className="border-b border-r border-rose-100 px-3 py-3 text-right font-semibold tabular-nums">{movement.movement_type === "vuelto" ? "-" : "+"}{currency === "bolivares" ? `Bs. ${amountFormat.format(movement.amount)}` : posMoney(movement.amount, "divisas")}</td><td className="border-b border-r border-rose-100 px-3 py-3">{movement.reference || "Sin referencia"}</td><td className="border-b border-rose-100 px-3 py-3">{movement.comment || "Sin comentarios"}</td></tr>;
                })}</tbody>
              </table>
            </div>
          </section>
        )}

        {filters.valid && !missingMigration && (
          closures.length === 0
            ? <p className="border-t border-rose-100 py-6 text-sm text-slate-600">No hay cierres registrados para las fechas seleccionadas.</p>
            : <div role="region" aria-label="Historial de cierres de caja" tabIndex={0} className="cash-closure-table overflow-x-auto rounded-lg border border-rose-100 bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600">
                <table className="w-full min-w-[980px] border-collapse text-left text-sm"><caption className="sr-only">Historial de cierres diarios individuales</caption>
                  <thead className="bg-rose-50 text-xs font-semibold text-slate-700"><tr><th scope="col" className="border-b border-r border-rose-100 px-3 py-3">Fecha</th><th scope="col" className="border-b border-r border-rose-100 px-3 py-3">Caja</th><th scope="col" className="border-b border-r border-rose-100 px-3 py-3">Estado</th><th scope="col" className="border-b border-r border-rose-100 px-3 py-3 text-right">Bs. esperado</th><th scope="col" className="border-b border-r border-rose-100 px-3 py-3 text-right">Bs. contado</th><th scope="col" className="border-b border-r border-rose-100 px-3 py-3 text-right">USD esperado</th><th scope="col" className="border-b border-r border-rose-100 px-3 py-3 text-right">USD contado</th><th scope="col" className="border-b border-rose-100 px-3 py-3">Acción</th></tr></thead>
                  <tbody>{closures.map((closure) => <tr key={closure.id}><td className="border-b border-r border-rose-100 px-3 py-3 whitespace-nowrap">{closure.closure_date}</td><td className="border-b border-r border-rose-100 px-3 py-3">{closure.cashier_name}<span className="cash-closure-muted block text-xs">{closure.cashier_username}</span></td><td className="border-b border-r border-rose-100 px-3 py-3"><span className={closure.status === "exacto" ? "font-semibold text-emerald-700" : "font-semibold text-amber-800"}>{closure.status === "exacto" ? "Exacto" : "Con diferencia"}</span></td><td className="border-b border-r border-rose-100 px-3 py-3 text-right tabular-nums">Bs. {amountFormat.format(closure.ves_expected)}</td><td className="border-b border-r border-rose-100 px-3 py-3 text-right tabular-nums">Bs. {amountFormat.format(closure.ves_declared)}</td><td className="border-b border-r border-rose-100 px-3 py-3 text-right tabular-nums">{posMoney(closure.usd_expected, "divisas")}</td><td className="border-b border-r border-rose-100 px-3 py-3 text-right tabular-nums">{posMoney(closure.usd_declared, "divisas")}</td><td className="border-b border-rose-100 px-3 py-3"><Link href={`/pos/cierre-caja?cierre=${closure.id}${filters.from ? `&desde=${filters.from}` : ""}${filters.to ? `&hasta=${filters.to}` : ""}`} className="inline-flex min-h-11 items-center font-semibold text-rose-700 underline">Ver detalle</Link></td></tr>)}</tbody>
                </table>
              </div>
        )}

        {filters.valid && !missingMigration && (page > 1 || closures.length === 25) && <nav aria-label="Páginas de cierres" className="mt-5 flex items-center gap-4 text-sm">{page > 1 && <Link href={historyHref(page - 1)} className="min-h-11 font-semibold text-rose-700 underline">Anterior</Link>}<span>Página {page}</span>{closures.length === 25 && <Link href={historyHref(page + 1)} className="min-h-11 font-semibold text-rose-700 underline">Siguiente</Link>}</nav>}
      </div>
    </main>
  );
}
