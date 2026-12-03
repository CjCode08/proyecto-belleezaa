"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import type { SellerOrderSummary } from "@/lib/sellers/order-summary";

const usd = new Intl.NumberFormat("es-VE", { style: "currency", currency: "USD" });
const ves = new Intl.NumberFormat("es-VE", { style: "currency", currency: "VES" });

function fulfillmentLabel(value: SellerOrderSummary["fulfillment"]) {
  return value === "delivery" ? "Delivery" : value === "envio_nacional" ? "Envio nacional" : "Retiro en tienda";
}

function paymentLabel(value: SellerOrderSummary["paymentMethod"]) {
  return value === "bolivares" ? "Bolivares" : value === "binance" ? "Binance" : "Efectivo en divisas";
}

export function OrderPreview({ order, onClose }: { order: SellerOrderSummary | null; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [copied, setCopied] = useState(false);
  const grandTotal = order ? order.totalUsd + order.shippingCostUsd : 0;

  useEffect(() => {
    if (order && !dialog.current?.open) dialog.current?.showModal();
    if (!order && dialog.current?.open) dialog.current.close();
  }, [order]);

  useEffect(() => () => {
    if (copyTimer.current) clearTimeout(copyTimer.current);
  }, []);

  if (!order) return null;
  const receipt = order;

  async function copySummary() {
    const lines = [
      `BELLEEZAA - ORD-${receipt.orderId.slice(0, 8).toUpperCase()}`,
      `Cliente: ${receipt.customerName}`,
      `Cedula: ${receipt.customerId}`,
      ...(receipt.customerPhone ? [`Telefono: ${receipt.customerPhone}`] : []),
      `Entrega: ${fulfillmentLabel(receipt.fulfillment)}`,
      ...(receipt.fulfillment === "pickup" ? [] : [`${receipt.state}, ${receipt.municipality}`, receipt.address]),
      `Pago: ${paymentLabel(receipt.paymentMethod)}`,
      "",
      ...receipt.items.map((item) => `${item.quantity} x ${item.name} - ${item.selection}: ${usd.format(item.totalUsd)}`),
      `Productos: ${usd.format(receipt.totalUsd)}`,
      `Costo de entrega: ${usd.format(receipt.shippingCostUsd)}`,
      `Total general: ${usd.format(grandTotal)}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), 2200);
    } catch {
      const copiedFallback = window.prompt("Copia este resumen:", lines.join("\n"));
      if (copiedFallback !== null) {
        setCopied(true);
        if (copyTimer.current) clearTimeout(copyTimer.current);
        copyTimer.current = setTimeout(() => setCopied(false), 2200);
      }
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="seller-order-preview-title" onClose={onClose} className="seller-order-preview fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl border border-rose-100 bg-white p-0 text-slate-800 shadow-xl backdrop:bg-slate-900/50">
      <article className="p-5 text-sm sm:p-7">
        <header className="text-center">
          <Image src="/faviconBelleezaa.png" alt="" width={36} height={36} className="mx-auto" />
          <h2 id="seller-order-preview-title" className="mt-2 text-xl font-bold">Belleezaa</h2>
          <p>Resumen de orden</p>
          <p className="mt-2 font-mono">Orden: ORD-{order.orderId.slice(0, 8).toUpperCase()}</p>
        </header>
        <div className="my-4 border-y border-rose-100 py-4">
          <p className="break-words">Cliente: {order.customerName}</p>
          <p>Cedula: {order.customerId}</p>
          {order.customerPhone && <p>Telefono: {order.customerPhone}</p>}
          <p>Atencion: {order.attentionChannel === "online" ? "Online" : "En tienda"}</p>
        </div>
        <div className="mb-4">
          <p>Entrega: {fulfillmentLabel(order.fulfillment)}</p>
          {order.fulfillment !== "pickup" && <>
            <p>Estado: {order.state}</p>
            <p>Municipio: {order.municipality}</p>
            <p className="whitespace-pre-wrap break-words">Direccion: {order.address}</p>
          </>}
          <p>Pago: {paymentLabel(order.paymentMethod)}</p>
          {order.fulfillment === "delivery" && order.paymentMethod === "efectivo" && <p className="break-words">Cancela con: {order.cashTender}</p>}
        </div>
        <ul className="divide-y divide-rose-100 border-y border-rose-100">
          {order.items.map((item, index) => (
            <li key={`${item.name}:${index}`} className="py-3">
              <div className="flex justify-between gap-3">
                <span className="min-w-0 break-words">{item.quantity} x {item.name}</span>
                <span className="shrink-0 tabular-nums">{usd.format(item.totalUsd)}</span>
              </div>
              <p className="break-words text-xs text-slate-600">{item.selection}</p>
            </li>
          ))}
        </ul>
        <div className="mt-4 space-y-1 text-right tabular-nums">
          <p>Total de productos: {usd.format(order.totalUsd)}</p>
          <p>{fulfillmentLabel(order.fulfillment)}: {usd.format(order.shippingCostUsd)}</p>
          <p className="border-t border-rose-100 pt-2 text-lg font-semibold">Total general: {usd.format(grandTotal)}</p>
          {order.paymentMethod === "bolivares" && order.exchangeRate && <p className="font-semibold">Total en bolivares: {ves.format(grandTotal * order.exchangeRate)}</p>}
        </div>
        <div className="seller-order-actions mt-5 flex flex-wrap gap-2">
          <button type="button" className="min-h-11 flex-1 rounded-xl bg-rose-600 px-4 font-semibold text-white transition-transform hover:bg-rose-700 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600" onClick={copySummary}>{copied ? "Resumen copiado" : "Copiar resumen"}</button>
          <button type="button" className="min-h-11 flex-1 rounded-xl border border-rose-200 px-4 font-semibold text-rose-700 transition-transform hover:bg-rose-50 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600" onClick={() => window.print()}>Imprimir / PDF</button>
          <button type="button" className="min-h-11 basis-full rounded-xl border border-rose-200 px-4 font-semibold text-rose-700 transition-transform hover:bg-rose-50 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600" onClick={() => dialog.current?.close()}>Cerrar</button>
        </div>
        <p role="status" aria-live="polite" className={`seller-order-toast mt-3 rounded-xl bg-emerald-100 px-3 py-2 text-center font-medium text-emerald-800 transition-opacity ${copied ? "opacity-100" : "pointer-events-none opacity-0"}`}>Resumen copiado</p>
      </article>
    </dialog>
  );
}
