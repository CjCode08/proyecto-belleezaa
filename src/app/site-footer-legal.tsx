export function SiteFooterLegal() {
  const year = new Date().getFullYear();

  return (
    <div className="mx-auto mt-8 flex max-w-7xl flex-col gap-3 border-t border-white/15 pt-5 text-xs leading-5 text-[#d8cfd2] sm:flex-row sm:items-center sm:justify-between">
      <p>
        © {year} BOUTIQUE CHICAS INTIMAS, C.A. · RIF J501231052 · Todos los derechos reservados.
      </p>
      <p>
        Proyecto desarrollado por{" "}
        <a
          href="https://www.instagram.com/promarkve/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center font-semibold text-[#ffb2b7] underline underline-offset-4 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          @promarkve <span className="sr-only">(se abre en otra pestaña)</span>
        </a>
      </p>
    </div>
  );
}
