import assert from "node:assert/strict";
import { test } from "node:test";
import { commercialWhatsAppUrl, validateCommercialCheckout } from "../src/lib/catalog/commercial-checkout.ts";

const variant = "10000000-0000-4000-8000-000000000001";
const bundle = "20000000-0000-4000-8000-000000000001";
test("valida variantes y bultos sin aceptar precios del cliente", () => {
  const result = validateCommercialCheckout({ customerName: "Ana", customerPhone: "0412", fulfillment: "pickup", payment: "bolivares", items: [{ kind: "variant", id: variant, quantity: 4, price: 0 }, { kind: "bundle", id: bundle, quantity: 1 }] });
  assert.equal(result.data.items[0].price, undefined);
  assert.equal(result.data.items.length, 2);
  assert.ok(validateCommercialCheckout({ ...result.data, items: [result.data.items[0], result.data.items[0]] }).error);
  assert.ok(validateCommercialCheckout({ ...result.data, fulfillment: "delivery", state: "Miranda" }).error);
});

test("permite efectivo en delivery solo con los billetes indicados", () => {
  const base = { customerName: "Ana", customerPhone: "0412", fulfillment: "delivery", payment: "efectivo", state: "Carabobo", municipality: "Valencia", address: "Calle 1", items: [{ kind: "variant", id: variant, quantity: 1 }] };
  assert.ok(validateCommercialCheckout(base).error);
  const valid = validateCommercialCheckout({ ...base, cashTender: "Un billete de $100" });
  assert.equal(valid.data.cashTender, "Un billete de $100");
  assert.ok(validateCommercialCheckout({ ...base, fulfillment: "envio_nacional", state: "Miranda", municipality: "Baruta", cashTender: "Billete de $100" }).error);
});

test("el mensaje incluye SKU, promoción y bulto desde importes guardados", () => {
  const order = { id: "00000000-0000-4000-8000-000000000001", isTest: true, customerName: "Ana", customerPhone: "0412", fulfillment: "pickup", payment: "bolivares", cashTender: null, state: null, municipality: null, address: null, exchangeRate: "100", rateDate: "2026-11-17", totalUsd: 114, totalVes: 11400,
    items: [{ kind: "variant", name: "Franela", size: "M", color: "Rojo", sku: "FRAN-M-R", quantity: 4, regularPriceUsd: 10, promotionPriceUsd: 8, promotionUnits: 3, bundlePriceUsd: 80, totalUsd: 34 }, { kind: "bundle", name: "Franela", size: null, color: null, sku: null, bundleDescription: "Surtido", quantity: 1, regularPriceUsd: 10, promotionPriceUsd: 8, promotionUnits: 0, bundlePriceUsd: 80, totalUsd: 80 }] };
  const message = new URL(commercialWhatsAppUrl(order, "584120000000", "test")).searchParams.get("text");
  assert.match(message, /Hola, deseo solicitar este pedido/);
  assert.match(message, /\*Correlativo:\* 00000000/);
  assert.doesNotMatch(message, /00000000-0000-4000-8000-000000000001/);
  assert.match(message, /SKU:\* FRAN-M-R/);
  assert.match(message, /Promoción:\* 3 × \$8\.00/);
  assert.match(message, /Bulto cerrado:\* Surtido/);
  assert.match(message, /\*Bs\. 11\.400,00\*/);
  assert.doesNotMatch(message, /CONDICIONES|sujetos a confirmación|El vendedor preparará/);
  assert.throws(() => commercialWhatsAppUrl({ ...order, totalUsd: 0 }, "584120000000", "test"));
  assert.throws(() => commercialWhatsAppUrl(order, "584120000000", "production"));
});

test("el mensaje de delivery en efectivo incluye la denominación para preparar el vuelto", () => {
  const order = { id: "00000000-0000-4000-8000-000000000001", isTest: true, customerName: "Ana", customerPhone: "0412", fulfillment: "delivery", payment: "efectivo", cashTender: "2 billetes de $20", state: "Carabobo", municipality: "Valencia", address: "Calle 1", exchangeRate: "100", rateDate: "2026-11-17", totalUsd: 10, totalVes: 1000,
    items: [{ kind: "variant", name: "Franela", size: "M", color: "Rojo", sku: null, bundleDescription: null, quantity: 1, regularPriceUsd: 10, promotionPriceUsd: null, promotionUnits: 0, bundlePriceUsd: null, totalUsd: 10 }] };
  const message = new URL(commercialWhatsAppUrl(order, "584120000000", "test")).searchParams.get("text");
  assert.match(message, /\*Pago:\* Efectivo/);
  assert.match(message, /\*Cancela con:\* 2 billetes de \$20/);
  assert.match(message, /\*Total de productos:\* \*\$10\.00\*/);
  assert.doesNotMatch(message, /Bs\.|Tasa aplicada|CONDICIONES|Delivery gratis|no está incluido en el total/);
  assert.throws(() => commercialWhatsAppUrl({ ...order, cashTender: "" }, "584120000000", "test"));
});