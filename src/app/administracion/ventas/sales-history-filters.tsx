"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

function isDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function SalesHistoryFilters({
  initialFrom,
  initialTo,
  today,
}: {
  initialFrom: string;
  initialTo: string;
  today: string;
}) {
  const router = useRouter();
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const [error, setError] = useState("");

  useEffect(() => {
    setFrom(initialFrom);
    setTo(initialTo);
  }, [initialFrom, initialTo]);

  function changeFrom(value: string) {
    setFrom(value);
    setError("");
  }

  function changeTo(value: string) {
    setTo(value);
    setError("");
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isDate(from) || !isDate(to)) {
      setError("Selecciona fechas válidas.");
      return;
    }
    if (from > to) {
      setError("La fecha Desde debe ser anterior o igual a la fecha Hasta.");
      return;
    }
    const params = new URLSearchParams({ desde: from, hasta: to });
    router.push(`/administracion/ventas?${params.toString()}`);
  }

  return (
    <form onSubmit={submit} noValidate className="mt-5 grid gap-3 border-b border-rose-100 pb-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto] sm:items-end">
      <label htmlFor="sales-history-from" className="text-sm font-semibold">Desde
        <input
          id="sales-history-from"
          name="desde"
          type="date"
          required
          value={from}
          onChange={(event) => changeFrom(event.target.value)}
          className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-slate-900 focus:border-rose-500 focus:ring-2 focus:ring-rose-200"
        />
      </label>
      <label htmlFor="sales-history-to" className="text-sm font-semibold">Hasta
        <input
          id="sales-history-to"
          name="hasta"
          type="date"
          required
          value={to}
          onChange={(event) => changeTo(event.target.value)}
          className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-slate-900 focus:border-rose-500 focus:ring-2 focus:ring-rose-200"
        />
      </label>
      <button type="submit" className="min-h-11 rounded-lg bg-rose-700 px-5 text-sm font-semibold text-white hover:bg-rose-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700">Filtrar</button>
      <Link href={`/administracion/ventas?desde=${today}&hasta=${today}`} className="inline-flex min-h-11 items-center justify-center rounded-lg border border-rose-200 px-4 text-sm font-semibold text-rose-700 hover:bg-rose-50">Hoy</Link>
      {error && <p role="alert" className="sm:col-span-4 text-sm font-medium text-red-700">{error}</p>}
    </form>
  );
}
