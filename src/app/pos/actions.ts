"use server";

import { requirePosProfile } from "@/lib/auth/pos-access";
import { parsePosAvailability, parsePosOrder, validPosPayment, type PosAvailability, type PosCurrency, type PosOrder, type PosPayment, type PosSelection } from "@/lib/pos/order";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseCommercialProduct, type CommercialProduct } from "@/lib/catalog/commercial";
import { filterPosSku } from "@/lib/pos/catalog";
import { revalidatePath } from "next/cache";

type Result = { order?: PosOrder; availability?: PosAvailability; error?: string; definitive?: boolean };

export async function searchPosSku(orderId: string, sku: string, offset = 0): Promise<{ products: CommercialProduct[]; hasMore?: boolean; error?: string }> {
  await requirePosProfile();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(orderId)
    || typeof sku !== "string" || !sku.trim() || sku.length > 120 || !Number.isSafeInteger(offset) || offset < 0 || offset > 1000000) return { products: [], error: "Ingresa el SKU de la prenda." };
  const client = await createSupabaseServerClient("pos");
  const { data, error } = await client.rpc("pos_catalog_products_for_order", { p_order: orderId, p_search: sku.trim(), p_offset: offset });
  if (error) return { products: [], error: failure(error).error };
  const rows = Array.isArray(data) ? data : [];
  return { products: filterPosSku(rows.slice(0,24).map(parseCommercialProduct),sku), hasMore: rows.length > 24 };
}

function failure(error: { code: string; message: string } | null): Result {
  const code = error?.code ?? "";
  if (["22023", "P0002", "40001", "42501"].includes(code)) return { error: error!.message, definitive: true };
  if (code === "PGRST202" || code === "42883") return { error: "Falta aplicar la migracion POS en Supabase de prueba.", definitive: true };
  console.error("Fallo de operacion POS", { code });
  return { error: "No se pudo confirmar la respuesta. Consulta la orden antes de registrar otro pago." };
}

export async function savePosOrder(orderId: string, revision: number, currency: PosCurrency, items: PosSelection[]): Promise<Result> {
  await requirePosProfile();
  const client = await createSupabaseServerClient("pos");
  const { data, error } = await client.rpc("pos_save_order", { p_order: orderId, p_revision: revision, p_currency: currency, p_items: items });
  if (error) return failure(error);
  const { data: availabilityData, error: availabilityError } = await client.rpc("pos_order_availability", { p_order: orderId });
  if (availabilityError) console.error("No se pudo actualizar disponibilidad POS:", availabilityError.code, availabilityError.message);
  return { order: parsePosOrder(data), availability: parsePosAvailability(availabilityData) };
}

export async function closePosOrder(payment: PosPayment): Promise<Result> {
  await requirePosProfile();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Caracas", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  if (!payment || !validPosPayment(payment, today)) return { error: "Revisa el metodo, referencia y fecha del pago.", definitive: true };
  const client = await createSupabaseServerClient("pos");
  const { data, error } = await client.rpc("pos_close_order_with_excess", {
    p_order: payment.orderId, p_revision: payment.revision, p_key: payment.key, p_currency: payment.currency,
    p_method: payment.method, p_reference: payment.reference, p_paid_on: payment.paidOn, p_comment: payment.comment, p_amount: payment.amount,
    p_received: payment.receivedAmount ?? null,
    p_excess_confirmed: payment.excessConfirmed ?? false,
  });
  if (error && ["PGRST202", "42883"].includes(error.code)) return { error: "Falta aplicar la migracion POS de excedentes y movimientos en Supabase de prueba.", definitive: true };
  return error ? failure(error) : { order: parsePosOrder(data) };
}

export async function deleteExpiredPosOrder(orderId: string, revision: number): Promise<Result> {
  await requirePosProfile();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(orderId)
    || !Number.isSafeInteger(revision) || revision < 1) return { error: "Orden invalida.", definitive: true };
  const client = await createSupabaseServerClient("pos");
  const { data, error } = await client.rpc("pos_delete_expired_order", { p_order: orderId, p_revision: revision });
  return error ? failure(error) : { order: parsePosOrder(data) };
}

export async function deleteExpiredPosOrderFromCard(orderId: string): Promise<Result> {
  await requirePosProfile();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(orderId)) return { error: "Orden invalida.", definitive: true };
  const client = await createSupabaseServerClient("pos");
  const current = await client.rpc("pos_get_order", { p_order: orderId });
  if (current.error || !current.data) return current.error ? failure(current.error) : { error: "Orden no encontrada.", definitive: true };
  const order = parsePosOrder(current.data);
  if (order.status !== "en_proceso") return { error: "Solo se pueden eliminar ordenes impagas.", definitive: true };
  return deleteExpiredPosOrder(orderId,order.revision);
}

function parseClosureAmount(value: string): number | null {
  if (!/^\d{1,12}(,\d{1,2})?$/.test(value)) return null;
  const amount = Number(value.replace(",", "."));
  return Number.isFinite(amount) && amount >= 0 && amount <= 999999999999.99
    ? Math.round(amount * 100) / 100
    : null;
}

export async function processPosCashClosure(input: {
  date: string;
  key: string;
  vesDeclared: string;
  usdDeclared: string;
  comment: string;
  cashierId?: string;
}): Promise<{ closure?: unknown; error?: string }> {
  await requirePosProfile();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)
    || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.key)
    || typeof input.comment !== "string" || input.comment.length > 1000) {
    return { error: "Revisa los datos del cierre." };
  }
  const vesDeclared = parseClosureAmount(input.vesDeclared);
  const usdDeclared = parseClosureAmount(input.usdDeclared);
  if (vesDeclared === null || usdDeclared === null) {
    return { error: "Ingresa montos válidos con hasta dos decimales y separador coma." };
  }
  const client = await createSupabaseServerClient("pos");
  let closureResult = await client.rpc("pos_create_cash_closure", {
    p_date: input.date,
    p_key: input.key,
    p_ves_declared: vesDeclared,
    p_usd_declared: usdDeclared,
    p_comment: input.comment,
    p_cashier: input.cashierId || null,
  });
  if (closureResult.error && ["PGRST202", "42883"].includes(closureResult.error.code)) {
    closureResult = await client.rpc("pos_create_cash_closure", {
      p_date: input.date,
      p_key: input.key,
      p_ves_declared: vesDeclared,
      p_usd_declared: usdDeclared,
      p_comment: input.comment,
    });
  }
  const { data, error } = closureResult;
  if (error) {
    if (["PGRST202", "42883"].includes(error.code)) return { error: "Falta aplicar la migración de cierre de caja en Supabase." };
    if (error.code === "23505") return { error: "Este usuario ya procesó el cierre de esta fecha." };
    return { error: error.message || "No se pudo procesar el cierre de caja." };
  }
  revalidatePath("/pos/transacciones");
  revalidatePath("/pos/cierre-caja");
  return { closure: data };
}

export async function previewPosCashClosure(input: {
  date: string;
  cashierId?: string;
}): Promise<{ preview?: unknown; error?: string }> {
  await requirePosProfile();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)
    || (input.cashierId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.cashierId))) {
    return { error: "Revisa la fecha y la caja seleccionada." };
  }
  const client = await createSupabaseServerClient("pos");
  let previewResult = await client.rpc("pos_preview_cash_closure", {
    p_date: input.date,
    p_cashier: input.cashierId || null,
  });
  if (previewResult.error && ["PGRST202", "42883"].includes(previewResult.error.code)) {
    previewResult = await client.rpc("pos_preview_cash_closure", {
      p_date: input.date,
    });
  }
  const { data, error } = previewResult;
  if (error) return { error: error.message || "No se pudo consultar el cierre." };
  return { preview: data };
}