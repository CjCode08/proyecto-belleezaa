export type PosFilterParams = { desde?: string | string[]; hasta?: string | string[]; moneda?: string | string[]; vendedor?: string | string[]; caja?: string | string[] };

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function parsePosFilters(params: PosFilterParams) {
  const from = typeof params.desde === "string" ? params.desde : "";
  const to = typeof params.hasta === "string" ? params.hasta : "";
  const currency = typeof params.moneda === "string" ? params.moneda : "";
  const seller = typeof params.vendedor === "string" ? params.vendedor : "";
  const cashier = typeof params.caja === "string" ? params.caja : "";
  const validSeller = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const valid = [params.desde, params.hasta, params.moneda].every(value => value === undefined || typeof value === "string")
    && (params.vendedor === undefined || typeof params.vendedor === "string")
    && (params.caja === undefined || typeof params.caja === "string")
    && (!from || validDate(from)) && (!to || validDate(to)) && (!from || !to || from <= to)
    && (currency === "" || currency === "bolivares" || currency === "divisas")
    && (seller === "" || validSeller.test(seller))
    && (cashier === "" || validSeller.test(cashier));
  return { from, to, currency, seller, cashier, valid };
}