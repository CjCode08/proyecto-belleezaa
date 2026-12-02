"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarCheck, X } from "lucide-react";
import { previewPosCashClosure, processPosCashClosure } from "./actions";

type Preview = {
  closure_date: string;
  bolivares: { income: number; outgoing: number; net: number };
  divisas: { income: number; outgoing: number; net: number };
  receipt_count: number;
  missing_tender_count: number;
  existing_closure_id: string | null;
};

const amountFormat = new Intl.NumberFormat("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

type CashierOption = { cashier_id: string; cashier_name: string; cashier_username: string };

export function CashClosureDialog({
  preview,
  cashiers,
  role,
  today,
}: {
  preview: Preview | null;
  cashiers: CashierOption[];
  role: string;
  today: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const keyRef = useRef("");
  const [closureDate, setClosureDate] = useState(preview?.closure_date ?? today);
  const [cashierId, setCashierId] = useState(role === "admin" ? cashiers[0]?.cashier_id ?? "" : "");
  const [currentPreview, setCurrentPreview] = useState(preview);
  const [vesDeclared, setVesDeclared] = useState("0,00");
  const [usdDeclared, setUsdDeclared] = useState("0,00");
  const [comment, setComment] = useState("");
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const openDialog = () => {
    keyRef.current = crypto.randomUUID();
    setMessage("");
    dialogRef.current?.showModal();
  };

  const refreshPreview = (date: string, selectedCashier: string) => {
    setClosureDate(date);
    setMessage("");
    startTransition(async () => {
      const result = await previewPosCashClosure({
        date,
        cashierId: role === "admin" ? selectedCashier : undefined,
      });
      if (result.error) {
        setCurrentPreview(null);
        setMessage(result.error);
        return;
      }
      setCurrentPreview(result.preview as Preview);
    });
  };

  const changeCashier = (value: string) => {
    setCashierId(value);
    setVesDeclared("0,00");
    setUsdDeclared("0,00");
    refreshPreview(closureDate, value);
  };

  const changeDate = (value: string) => {
    setVesDeclared("0,00");
    setUsdDeclared("0,00");
    refreshPreview(value, cashierId);
  };

  const submit = () => {
    if (!currentPreview) return;
    const parse = (value: string) => Number(value.replace(",", "."));
    const ves = parse(vesDeclared);
    const usd = parse(usdDeclared);
    const vesDiffers = Number.isFinite(ves) && Math.round(ves * 100) / 100 !== Number(currentPreview.bolivares.net);
    const usdDiffers = Number.isFinite(usd) && Math.round(usd * 100) / 100 !== Number(currentPreview.divisas.net);
    if ((vesDiffers || usdDiffers) && !comment.trim()) {
      setMessage("Es obligatorio escribir un comentario cuando existe una diferencia.");
      return;
    }
    startTransition(async () => {
      const result = await processPosCashClosure({
        date: currentPreview.closure_date,
        key: keyRef.current,
        vesDeclared,
        usdDeclared,
        comment,
        cashierId: role === "admin" ? cashierId : undefined,
      });
      if (result.error) {
        setMessage(result.error);
        return;
      }
      dialogRef.current?.close();
      router.refresh();
    });
  };

  const closureDisabled = !currentPreview
    || currentPreview.receipt_count === 0
    || (currentPreview.missing_tender_count ?? 0) > 0
    || Boolean(currentPreview.existing_closure_id);
  const previewMissing = currentPreview?.missing_tender_count ?? 0;

  return (
    <>
      <button type="button" onClick={openDialog} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 text-sm font-semibold text-white shadow-sm hover:bg-rose-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600">
        <CalendarCheck size={18} aria-hidden="true" /> Procesar cierre
      </button>
      <dialog ref={dialogRef} aria-labelledby="cash-closure-title" className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl rounded-2xl border border-rose-100 bg-white p-0 text-slate-800 shadow-xl backdrop:bg-slate-950/40 dark:bg-slate-900 dark:text-slate-100">
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-rose-100 bg-white px-5 py-4 dark:bg-slate-900">
          <div><p className="text-xs font-semibold uppercase tracking-wide text-rose-700">Cierre individual</p><h2 id="cash-closure-title" className="mt-1 text-xl font-semibold">Procesar caja</h2></div>
          <button type="button" onClick={() => dialogRef.current?.close()} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-slate-600 hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600" aria-label="Cerrar"><X size={20} aria-hidden="true" /></button>
        </div>
        <div className="space-y-5 p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium">Fecha del cierre
              <input type="date" value={closureDate} max={today} min="1900-01-01" onChange={(event) => changeDate(event.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-slate-900 focus:border-rose-500 focus:ring-2 focus:ring-rose-200" />
            </label>
            {role === "admin" && <label className="text-sm font-medium">Caja
              <select value={cashierId} onChange={(event) => changeCashier(event.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-slate-900 focus:border-rose-500 focus:ring-2 focus:ring-rose-200">
                {cashiers.map((cashier) => <option key={cashier.cashier_id} value={cashier.cashier_id}>{cashier.cashier_name} ({cashier.cashier_username})</option>)}
              </select>
            </label>}
          </div>
          {currentPreview?.existing_closure_id && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">Esta caja ya tiene registrado el cierre de esta fecha.</p>}
          {previewMissing > 0 && <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Hay {previewMissing} cobro(s) sin monto recibido registrado. No se puede procesar el cierre.</p>}
          {currentPreview ? <>
          <div className="grid gap-3 sm:grid-cols-2">
            <article className="rounded-xl border border-rose-100 p-4"><h3 className="font-semibold">Bolívares</h3><dl className="mt-3 space-y-2 text-sm"><div className="flex justify-between gap-3"><dt>Ingresos</dt><dd>Bs. {amountFormat.format(currentPreview.bolivares.income)}</dd></div><div className="flex justify-between gap-3"><dt>Vuelto</dt><dd>Bs. {amountFormat.format(currentPreview.bolivares.outgoing)}</dd></div><div className="flex justify-between gap-3 border-t border-rose-100 pt-2 font-semibold"><dt>Neto esperado</dt><dd>Bs. {amountFormat.format(currentPreview.bolivares.net)}</dd></div></dl></article>
            <article className="rounded-xl border border-rose-100 p-4"><h3 className="font-semibold">Divisas</h3><dl className="mt-3 space-y-2 text-sm"><div className="flex justify-between gap-3"><dt>Ingresos</dt><dd>{amountFormat.format(currentPreview.divisas.income)} USD</dd></div><div className="flex justify-between gap-3"><dt>Vuelto</dt><dd>{amountFormat.format(currentPreview.divisas.outgoing)} USD</dd></div><div className="flex justify-between gap-3 border-t border-rose-100 pt-2 font-semibold"><dt>Neto esperado</dt><dd>{amountFormat.format(currentPreview.divisas.net)} USD</dd></div></dl></article>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300">{currentPreview.receipt_count} cobro(s) registrado(s) por esta caja en la fecha.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium">Bolívares contado
              <input value={vesDeclared} onChange={(event) => setVesDeclared(event.target.value)} inputMode="decimal" autoComplete="off" className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 tabular-nums text-slate-900 focus:border-rose-500 focus:ring-2 focus:ring-rose-200" />
            </label>
            <label className="text-sm font-medium">USD contado
              <input value={usdDeclared} onChange={(event) => setUsdDeclared(event.target.value)} inputMode="decimal" autoComplete="off" className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 tabular-nums text-slate-900 focus:border-rose-500 focus:ring-2 focus:ring-rose-200" />
            </label>
          </div>
          <label className="block text-sm font-medium">Comentarios
            <textarea value={comment} onChange={(event) => setComment(event.target.value)} maxLength={1000} rows={3} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:border-rose-500 focus:ring-2 focus:ring-rose-200" />
          </label>
          {message && <p role="alert" className="text-sm font-medium text-red-700">{message}</p>}
          </> : <p className="text-sm text-slate-600">Selecciona una fecha y una caja válida.</p>}
        </div>
        <div className="sticky bottom-0 flex flex-wrap justify-end gap-3 border-t border-rose-100 bg-white px-5 py-4 dark:bg-slate-900">
          <button type="button" onClick={() => dialogRef.current?.close()} className="min-h-11 rounded-xl border border-rose-200 px-4 text-sm font-semibold text-rose-700 hover:bg-rose-50">Cancelar</button>
          <button type="button" onClick={submit} disabled={pending || closureDisabled} className="min-h-11 rounded-xl bg-rose-600 px-4 text-sm font-semibold text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60">{pending ? "Procesando…" : "Confirmar cierre"}</button>
        </div>
      </dialog>
    </>
  );
}
