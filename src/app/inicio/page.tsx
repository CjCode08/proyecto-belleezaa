import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, Camera, CreditCard, MapPin, MessageCircle, Music2, ShoppingBag, Truck } from "lucide-react";
import { Lobster, Outfit, Plus_Jakarta_Sans } from "next/font/google";
import { connection } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { catalogPageHref } from "@/lib/catalog/search";
import { parseCommercialProduct } from "@/lib/catalog/commercial";
import { ThemeToggle } from "../theme-toggle";
import { MobileNav } from "./mobile-nav";

export const instant = false;
export const metadata: Metadata = {
  title: "Belleezaa | Inicio",
  description: "Conoce Belleezaa y explora nuestro catálogo de prendas.",
};

const lobster = Lobster({ weight: "400", subsets: ["latin"], variable: "--font-inicio-brand", display: "swap" });
const outfit = Outfit({ subsets: ["latin"], variable: "--font-inicio-heading", display: "swap" });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-inicio-body", display: "swap" });
const contactUrl = "https://wa.me/584124580887";
const locationUrl = "https://maps.app.goo.gl/S1K6KRjyCaNy12wM6";

export default async function StoreHomePage() {
  await connection();
  const supabase = await createSupabaseServerClient();
  const maintenance = process.env.CATALOG_MAINTENANCE === "true";
  const [categoriesResult, productsResult] = maintenance
    ? [{ data: [] as string[] }, { data: [] }]
    : await Promise.all([
      supabase.rpc("catalog_filter_categories"),
      supabase.rpc("catalog_commercial_products", { p_search: "", p_offset: 0, p_audience: "", p_category: "" }),
    ]);
  const categories = categoriesResult.data ?? [];
  const products = (productsResult.data ?? []).slice(0, 12).map(parseCommercialProduct);
  const imagesResult = products.length
    ? await supabase.rpc("catalog_product_images", { p_product_ids: products.map((product) => product.id) })
    : { data: [] };
  const firstImages = new Map<string, string>();
  for (const image of imagesResult.data ?? []) {
    if (!firstImages.has(image.product_id)) firstImages.set(image.product_id, image.image_url);
  }
  const imagePaths = [...firstImages.values()];
  const signedResult = imagePaths.length
    ? await supabase.storage.from("catalogo-optimizado").createSignedUrls(imagePaths, 300)
    : { data: [] };
  const imageUrls = new Map((signedResult.data ?? []).filter((image) => image.path && image.signedUrl && !image.error).map((image) => [image.path!, image.signedUrl!]));
  const productImage = (productId: string) => {
    const path = firstImages.get(productId);
    return path ? imageUrls.get(path) : undefined;
  };
  return (
    <div className={`inicio-page ${lobster.variable} ${outfit.variable} ${jakarta.variable} bg-[#faf9f6] font-[family-name:var(--font-inicio-body)] text-[#1e1a1c]`}>
      <a href="#contenido" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3">Ir al contenido</a>
      <header className="border-b border-[#e8e6e1] bg-[#faf9f6]">
        <nav aria-label="Navegación principal" className="mx-auto flex min-h-16 max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2 sm:px-6 lg:px-8">
          <Link href="/inicio" className="inline-flex items-center font-[family-name:var(--font-inicio-brand)] text-3xl text-[#ff0126]">
            Belleezaa
          </Link>
          <div className="hidden flex-wrap items-center justify-end gap-2 text-sm font-semibold md:flex">
            <Link href="/inicio" className="catalog-nav-link catalog-nav-link-current inline-flex min-h-11 items-center rounded-md px-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff0126]" aria-current="page">Inicio</Link>
            <Link href="/catalogo" className="catalog-nav-link inline-flex min-h-11 items-center rounded-md px-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff0126]">Catálogo</Link>
              <a href="#categorias" className="catalog-nav-link inline-flex min-h-11 items-center rounded-md px-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff0126]">Categorías</a>
              <a href="#nosotros" className="catalog-nav-link inline-flex min-h-11 items-center rounded-md px-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff0126]">Nosotros</a>
              <a href={contactUrl} target="_blank" rel="noopener noreferrer" className="catalog-nav-link inline-flex min-h-11 items-center gap-2 rounded-md px-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff0126]"><MessageCircle size={17} aria-hidden="true" /> Contacto</a>
              <ThemeToggle />
          </div>
          <div className="flex items-center gap-2 md:hidden">
            <ThemeToggle />
            <MobileNav contactUrl={contactUrl} />
          </div>
        </nav>
      </header>

      <main id="contenido">
        <section className="inicio-home-hero relative isolate overflow-hidden border-b-8 border-[#ff0126]">
          <div className="inicio-hero-effects pointer-events-none absolute inset-0" aria-hidden="true">
            <span className="inicio-wave inicio-wave-one" />
            <span className="inicio-wave inicio-wave-two" />
          </div>
          <div className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
            <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(360px,.95fr)]">
              <div className="inicio-hero-copy relative z-10 max-w-2xl">
                <p className="mb-4 text-xs font-bold uppercase tracking-[0.18em] text-[#ff0126]">BOUTIQUE CHICAS ÍNTIMAS</p>
                <h1 className="font-[family-name:var(--font-inicio-brand)] text-[clamp(3.25rem,8vw,6.25rem)] leading-[0.92] text-[#1e1a1c] text-balance">
                  Prendas para ti y para <span className="inicio-hero-silver text-[#ff0126]">toda</span> tu familia
                </h1>
                <p className="mt-6 max-w-xl text-base leading-7 text-[#5b4041] sm:text-lg">
                  Somos tu mayorista de confianza en el estado Carabobo. Compra al mayor o al detal con envíos a todo el país.
                </p>
                <div className="mt-8 flex flex-wrap gap-3">
                  <Link href="/catalogo" className="inicio-catalog-cta inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-[#ff0126] shadow-[0_12px_28px_rgba(103,0,15,.28)] ring-1 ring-white/70 transition-all hover:-translate-y-0.5 hover:bg-[#fff1f4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-reduce:transition-none">
                    Explorar catálogo <ArrowRight size={17} aria-hidden="true" />
                  </Link>
                </div>
                <div className="mt-7 flex items-center gap-3 text-sm text-[#5b4041]">
                  <div className="inicio-hero-stars flex gap-0.5 text-[#ff0126]" aria-label="Atención personalizada">
                    <span aria-hidden="true">★★★★★</span>
                  </div>
                  <span>Atención cercana para mayoristas y clientes</span>
                </div>
              </div>

              <div className="relative hidden min-h-[390px] items-center justify-center lg:flex" aria-hidden="true">
                <div className="inicio-hero-orbit absolute size-[330px] rounded-full" />
                <div className="absolute left-4 top-16 rounded-2xl border border-[#ff0126]/20 bg-white/85 px-5 py-4 shadow-[0_18px_40px_rgba(217,0,32,.10)] backdrop-blur-md">
                  <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#ff0126]">Belleezaa</span>
                  <p className="mt-1 font-[family-name:var(--font-inicio-heading)] text-xl font-semibold text-[#1e1a1c]">Para toda la familia</p>
                </div>
                <div className="absolute bottom-12 right-0 rounded-2xl border border-[#ff0126]/20 bg-white/85 px-5 py-4 shadow-[0_18px_40px_rgba(217,0,32,.10)] backdrop-blur-md">
                  <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#ff0126]">Compra fácil</span>
                  <p className="mt-1 font-[family-name:var(--font-inicio-heading)] text-xl font-semibold text-[#1e1a1c]">Mayor y detal</p>
                </div>
                <div className="absolute bottom-16 left-14 size-3 rounded-full bg-[#ff0126] shadow-[0_0_18px_rgba(255,1,38,.45)]" />
                <div className="absolute right-16 top-12 size-2 rounded-full bg-[#ff0126]/70" />
              </div>
            </div>

            <div className="inicio-trust-strip mt-10 grid gap-px overflow-hidden rounded-2xl border border-[#ff0126]/20 sm:grid-cols-2 lg:grid-cols-4">
              <div className="inicio-trust-card flex items-start gap-3 px-5 py-5">
                <ShoppingBag size={22} className="shrink-0 text-[#ff0126]" aria-hidden="true" />
                <div><h2 className="text-sm font-semibold">Mayor y detal</h2><p className="mt-1 text-xs leading-5 text-[#5b4041]">Precios especiales para emprendedores.</p></div>
              </div>
              <div className="inicio-trust-card flex items-start gap-3 px-5 py-5">
                <Truck size={22} className="shrink-0 text-[#ff0126]" aria-hidden="true" />
                <div><h2 className="text-sm font-semibold">Delivery Carabobo</h2><p className="mt-1 text-xs leading-5 text-[#5b4041]">Entrega rápida en Valencia y zonas cercanas.</p></div>
              </div>
              <div className="inicio-trust-card flex items-start gap-3 px-5 py-5">
                <Truck size={22} className="shrink-0 text-[#ff0126]" aria-hidden="true" />
                <div><h2 className="text-sm font-semibold">Envíos nacionales</h2><p className="mt-1 text-xs leading-5 text-[#5b4041]">Despachos seguros a todo el país.</p></div>
              </div>
              <div className="inicio-trust-card flex items-start gap-3 px-5 py-5">
                <CreditCard size={22} className="shrink-0 text-[#ff0126]" aria-hidden="true" />
                <div><h2 className="text-sm font-semibold">Pagos flexibles</h2><p className="mt-1 text-xs leading-5 text-[#5b4041]">Bolívares, Binance y efectivo en retiro.</p></div>
              </div>
            </div>
          </div>
        </section>

        <section id="categorias" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#e8e6e1] pb-5">
            <div><p className="text-xs font-semibold uppercase text-[#ff0126]">Explora la tienda</p><h2 className="mt-2 font-[family-name:var(--font-inicio-heading)] text-3xl font-semibold">Categorías</h2></div>
            <Link href="/catalogo" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#ff0126] hover:underline">Ver todo el catálogo <ArrowRight size={16} aria-hidden="true" /></Link>
          </div>
          {categories.length > 0 ? <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {categories.map((category) => {
              const product = products.find((item) => item.category === category && productImage(item.id));
              const image = product ? productImage(product.id) : undefined;
              return <Link key={category} href={catalogPageHref(1, "", "", category)} className="catalog-product-card group overflow-hidden rounded-lg border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff0126]">
                <div className="catalog-product-image relative aspect-[4/3] overflow-hidden">{image && <Image src={image} alt={product?.name ?? ""} fill unoptimized sizes="(max-width: 640px) 50vw, 25vw" className="object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none" />}</div>
                <div className="flex min-h-16 items-center justify-between gap-2 px-4 py-3"><span className="break-words font-semibold">{category}</span><ArrowRight size={18} aria-hidden="true" className="shrink-0 text-[#ff0126]" /></div>
              </Link>;
            })}
          </div> : <p className="catalog-product-muted mt-6 text-sm">Consulta las prendas disponibles en el catálogo.</p>}
        </section>

        <section id="nosotros" className="scroll-mt-20 border-y border-[#e8e6e1] bg-white">
          <div className="mx-auto grid max-w-7xl gap-5 px-4 py-12 sm:px-6 md:grid-cols-[1fr_2fr] lg:px-8 lg:py-16">
            <div><p className="text-xs font-semibold uppercase text-[#ff0126]">Conócenos</p><h2 className="mt-2 font-[family-name:var(--font-inicio-heading)] text-3xl font-semibold">Quiénes somos</h2></div>
            <div className="max-w-2xl"><p className="text-base leading-7 text-[#5b4041]">Belleezaa, Somos Boutique Chicas Intimas tu mayorista de confianza y donde puedes conseguir las prendas para vestir a toda tu familia. Te acompañamos a elegir entre las opciones disponibles en nuestro catálogo.</p><a href={locationUrl} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#ff0126] hover:underline"><MapPin size={18} aria-hidden="true" /> Visítanos en Boutique Chicas Íntimas <ArrowRight size={16} aria-hidden="true" /></a></div>
          </div>
        </section>

        <section id="compras" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <p className="text-xs font-semibold uppercase text-[#ff0126]">Tu pedido</p>
          <h2 className="mt-2 font-[family-name:var(--font-inicio-heading)] text-3xl font-semibold">Condiciones de compra</h2>
          <div className="mt-6 grid gap-6 border-t border-[#e8e6e1] pt-6 sm:grid-cols-3">
            <div><h3 className="font-semibold">Disponibilidad y precios</h3><p className="mt-2 text-sm leading-6 text-[#5b4041]">El vendedor confirma la disponibilidad y los precios por WhatsApp.</p></div>
            <div><h3 className="font-semibold">Entrega</h3><p className="mt-2 text-sm leading-6 text-[#5b4041]">Retiro en tienda, delivery en Carabobo o envío nacional. El costo de entrega se acuerda con el vendedor.</p></div>
            <div><h3 className="font-semibold">Formas de pago</h3><p className="mt-2 text-sm leading-6 text-[#5b4041]">Bolívares o Binance. Efectivo disponible para retiro en tienda.</p></div>
          </div>
          <a href={contactUrl} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#ff0126] hover:underline"><MessageCircle size={18} aria-hidden="true" /> Consultar condiciones por WhatsApp</a>
        </section>
      </main>

      <footer className="bg-[#1e1a1c] px-4 py-10 text-white sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-7xl gap-8 sm:grid-cols-2 lg:grid-cols-3">
          <div><p className="font-[family-name:var(--font-inicio-brand)] text-3xl">Belleezaa</p><p className="mt-2 text-sm text-[#e9e0e3]">Somos tu mayorista de confianza</p></div>
          <div><h2 className="text-sm font-semibold">Síguenos</h2><div className="mt-3 flex flex-col items-start text-sm">
            <a href="https://www.instagram.com/bo.chicasintimas/" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 hover:underline"><Camera size={17} aria-hidden="true" /> Instagram</a>
            <a href="https://www.tiktok.com/@bo.chicasintimas?_r=1&_t=ZS-9BXKSgJtj4n" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 hover:underline"><Music2 size={17} aria-hidden="true" /> TikTok</a>
            <a href="https://whatsapp.com/channel/0029VakYaoQ4IBhD6xo4vq1u" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 hover:underline"><MessageCircle size={17} aria-hidden="true" /> Canal de WhatsApp</a>
          </div></div>
          <div><h2 className="text-sm font-semibold">Visítanos</h2><p className="mt-3 text-sm leading-6 text-[#e9e0e3]">Boutique Chicas Íntimas, 2003, Valencia, Carabobo</p><a href={locationUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm text-[#ffb2b7] hover:underline"><MapPin size={17} aria-hidden="true" /> Cómo llegar</a><p><a href="#compras" className="inline-flex min-h-11 items-center text-sm hover:underline">Condiciones de compra</a></p></div>
        </div>
      </footer>
    </div>
  );
}
