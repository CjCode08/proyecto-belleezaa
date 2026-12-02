import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

const source = await readFile(new URL("../src/app/administracion/page.tsx", import.meta.url), "utf8");

test("la tabla de vendedores usa USD como encabezado y montos sin moneda", () => {
  assert.match(source, /Mejor en ventas: .*seller_name.*chartUsd\.format/);
  assert.doesNotMatch(source, /Mayor venta:/);
  assert.match(source, /chartUsd\.format\(seller\.usd_equivalent\)/);
});

test("las tablas administrativas reducen espaciado y usan montos numéricos", () => {
  assert.match(source, /min-w-\[500px\]/);
  assert.equal((source.match(/>USD<\/th>/g) ?? []).length, 2);
  assert.doesNotMatch(source, /USD eq\.<\/th>/);
  assert.match(source, /chartUsd\.format\(product\.usd_equivalent\)/);
});

test("el panel administrativo enlaza al historial de ventas", () => {
  assert.match(source, />Ventas<\/Link>/);
  assert.match(source, /href="\/administracion\/ventas"/);
});

test("el historial de ventas incluye fechas, monedas, atención, vendedor y recibos", async () => {
  const salesSource = await readFile(new URL("../src/app/administracion/ventas/page.tsx", import.meta.url), "utf8");
  const filtersSource = await readFile(new URL("../src/app/administracion/ventas/sales-history-filters.tsx", import.meta.url), "utf8");
  assert.match(salesSource, /SalesHistoryFilters/);
  assert.match(filtersSource, /name="desde"/);
  assert.match(filtersSource, /name="hasta"/);
  assert.match(filtersSource, /router\.push/);
  assert.match(filtersSource, /from > to/);
  assert.match(salesSource, /Totales globales/);
  assert.match(salesSource, /Totales por vendedor/);
  assert.match(salesSource, /Atención/);
  assert.match(salesSource, /Vendedor/);
  assert.match(salesSource, /Moneda/);
  assert.match(salesSource, /Monto/);
  assert.match(salesSource, /ReceiptText/);
  assert.match(salesSource, /role="region"/);
  assert.match(salesSource, /tabIndex=\{0\}/);
});
