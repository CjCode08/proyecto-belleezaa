import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

const [home, catalog] = await Promise.all([
  readFile(new URL("../src/app/inicio/page.tsx", import.meta.url), "utf8"),
  readFile(new URL("../src/app/catalogo/page.tsx", import.meta.url), "utf8"),
]);
const footerLegal = await readFile(new URL("../src/app/site-footer-legal.tsx", import.meta.url), "utf8");

test("la portada usa el nuevo texto comercial y la nueva presentación", () => {
  assert.match(home, /BOUTIQUE CHICAS ÍNTIMAS/);
  assert.match(home, /Prendas para ti y para/);
  assert.match(home, />toda</);
  assert.match(home, /<\/span> la familia/);
  assert.match(home, /Somos tu mayorista de confianza en el estado Carabobo\. Compra al mayor o al detal con envíos a todo el país\./);
  assert.match(home, /Belleezaa, Somos Boutique Chicas Intimas tu mayorista de confianza y donde puedes conseguir las prendas para vestir a toda tu familia\. Te acompañamos a elegir entre las opciones disponibles en nuestro catálogo\./);
  assert.match(home, /Somos tu mayorista de confianza/);
});

test("la portada usa el rojo solicitado y mantiene el nombre sin logo", () => {
  assert.match(home, /bg-\[#ff0126\]/);
  assert.match(home, /border-\[#ff0126\]/);
  assert.doesNotMatch(home, /<Image src="\/faviconBelleezaa\.png"/);
  assert.doesNotMatch(catalog, /<Image src="\/faviconBelleezaa\.png"/);
  assert.match(catalog, /catalog-brand-link.*text-3xl/);
  assert.match(catalog, /Somos tu mayorista de confianza/);
});

test("portada y catálogo comparten el rojo principal", () => {
  const commerce = `${home}\n${catalog}`;
  assert.doesNotMatch(commerce, /#b50638|#92002a|#720429|#a90c38/);
  assert.match(commerce, /ff0126/);
});

test("la e-commerce coloca el tema dentro de la navegación", () => {
  assert.match(home, /<ThemeToggle \/>/);
  assert.match(catalog, /import \{ ThemeToggle \} from "\.\.\/theme-toggle"/);
  assert.match(catalog, /<ThemeToggle \/>/);
  assert.match(catalog, /sticky top-0/);
  assert.doesNotMatch(catalog, /sticky top-12/);
});

test("portada y catálogo comparten el crédito legal y de desarrollo", () => {
  assert.match(home, /<SiteFooterLegal \/>/);
  assert.match(catalog, /<SiteFooterLegal \/>/);
  assert.match(footerLegal, /BOUTIQUE CHICAS INTIMAS, C\.A\./);
  assert.match(footerLegal, /RIF J501231052/);
  assert.match(footerLegal, /Powered by/);
  assert.match(footerLegal, /https:\/\/www\.instagram\.com\/promarkve\//);
  assert.match(footerLegal, /font-bold/);
  assert.match(footerLegal, /no-underline/);
  assert.match(footerLegal, />\s*Promark\s*</);
});
