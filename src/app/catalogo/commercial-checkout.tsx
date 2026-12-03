"use client";

import { useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { venezuelaMunicipalities } from "@/lib/catalog/venezuela";
import { validateCommercialCheckout, type CommercialCheckoutItem, type CommercialCheckoutRequest } from "@/lib/catalog/commercial-checkout";
import { prepareCheckoutWindow } from "@/lib/catalog/checkout-navigation";
import type { CommercialItem } from "@/lib/catalog/commercial";
import { CheckoutTurnstile } from "./checkout-turnstile";

type Session = { kind: "pending"; key: string; request: CommercialCheckoutRequest } | { kind: "saved"; orderId: string; whatsappUrl: string; request: CommercialCheckoutRequest; cartHandled: boolean; cartError?: boolean };
type CheckoutField = "customerName" | "customerPhone" | "fulfillment" | "payment" | "cashTender" | "state" | "municipality" | "address";
type CheckoutControl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
const empty = () => "";
const field = "mt-1 min-h-11 w-full rounded-md border border-[#d6d3cd] bg-white px-3 py-2 text-[#1e1a1c]";
const fieldError = "mt-1 text-sm text-red-700";
function snapshot(key: string) { try { return sessionStorage.getItem(key) ?? ""; } catch { return "unavailable"; } }
function subscribe(callback: () => void) { window.addEventListener("belleza-commercial-checkout", callback); return () => window.removeEventListener("belleza-commercial-checkout", callback); }
function save(key: string, value: Session | null) { if (value) sessionStorage.setItem(key, JSON.stringify(value)); else sessionStorage.removeItem(key); window.dispatchEvent(new Event("belleza-commercial-checkout")); }
function parse(raw: string): Session | null {
  if (!raw) return null;
  const value: unknown = JSON.parse(raw);
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Sesión inválida.");
  const row = value as Record<string, unknown>;
  const request = validateCommercialCheckout(row.request);
  if ("error" in request) throw new Error("Sesión inválida.");
  if (row.kind === "pending" && typeof row.key === "string" && /^[0-9a-f]{64}$/.test(row.key)) return { kind: "pending", key: row.key, request: request.data };
  if (row.kind === "saved" && typeof row.orderId === "string" && typeof row.whatsappUrl === "string" && typeof row.cartHandled === "boolean" && (row.cartError === undefined || typeof row.cartError === "boolean")) {
    const url = new URL(row.whatsappUrl);
    if (url.protocol === "https:" && url.hostname === "wa.me" && /^\/[1-9][0-9]{7,14}$/.test(url.pathname)) return { kind: "saved", orderId: row.orderId, whatsappUrl: url.toString(), request: request.data, cartHandled: row.cartHandled, cartError: row.cartError };
  }
  throw new Error("Sesión inválida.");
}

export function CommercialCheckout({ items, payment, setPayment, rateAvailable, siteKey, mode, cartOpen, clear }: {
  items: CommercialItem[]; payment: CommercialCheckoutRequest["payment"]; setPayment: (value: CommercialCheckoutRequest["payment"]) => void;
  rateAvailable: boolean; siteKey: string | null; mode: "test" | "production"; cartOpen: boolean; clear: (items: CommercialCheckoutItem[]) => boolean;
}) {
  const key = `belleza-commercial-checkout-${mode}-v1`;
  const raw = useSyncExternalStore(subscribe, () => snapshot(key), empty);
  const [fulfillment, setFulfillment] = useState<CommercialCheckoutRequest["fulfillment"]>("pickup");
  const [state, setState] = useState("");
  const [municipality, setMunicipality] = useState("");
  const [cashTender, setCashTender] = useState("");
  const [token, setToken] = useState("");
  const [resetCount, setResetCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<CheckoutField, string>>>({});
  const [fieldAnnouncement, setFieldAnnouncement] = useState("");
  const inFlight = useRef(false);
  const fieldRefs = useRef<Partial<Record<CheckoutField, CheckoutControl>>>({});
  let session: Session | null = null;
  let sessionError = "";
  try { session = parse(raw); } catch { sessionError = "No se puede recuperar la solicitud. Comprueba si fue guardada antes de iniciar otra."; }
  function setFieldRef(fieldName: CheckoutField, control: CheckoutControl | null) {
    if (control) fieldRefs.current[fieldName] = control;
  }
  function clearFieldError(fieldName: CheckoutField) {
    setFieldErrors((current) => current[fieldName] ? { ...current, [fieldName]: undefined } : current);
  }
  function validateField(fieldName: CheckoutField, value: string) {
    let message = "";
    if (fieldName === "customerName" && (!value.trim() || value.trim().length > 120 || /[\u0000-\u001f\u007f]/.test(value))) {
      message = "Ingresa tu nombre y apellido.";
    }
    if (fieldName === "customerPhone" && (!value.trim() || value.trim().length > 30 || /[\u0000-\u001f\u007f]/.test(value))) {
      message = "Ingresa un teléfono válido.";
    }
    if (fieldName === "fulfillment" && !["pickup", "delivery", "envio_nacional"].includes(value)) {
      message = "Selecciona una forma de entrega.";
    }
    if (fieldName === "payment" && !["bolivares", "binance", "efectivo"].includes(value)) {
      message = "Selecciona un método de pago.";
    }
    if (fieldName === "payment" && value === "efectivo" && fulfillment === "envio_nacional") {
      message = "El pago en efectivo solo está disponible para retiro o delivery.";
    }
    if (fieldName === "cashTender" && fulfillment === "delivery" && payment === "efectivo" && (!value.trim() || value.trim().length > 200 || /[\u0000-\u001f\u007f]/.test(value))) {
      message = "Indica con qué billete o billetes vas a pagar.";
    }
    if (fieldName === "state" && fulfillment !== "pickup" && (!state || !Object.hasOwn(venezuelaMunicipalities, state) || fulfillment === "delivery" && state !== "Carabobo")) {
      message = fulfillment === "delivery" ? "Selecciona Carabobo como estado." : "Selecciona un estado.";
    }
    if (fieldName === "municipality" && fulfillment !== "pickup" && (!municipality || !(venezuelaMunicipalities[state] ?? []).includes(municipality))) {
      message = "Selecciona un municipio.";
    }
    if (fieldName === "address" && fulfillment !== "pickup" && (!value.trim() || value.trim().length > 500 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value))) {
      message = "Ingresa una dirección válida.";
    }
    setFieldErrors((current) => ({ ...current, [fieldName]: message || undefined }));
    if (message) setFieldAnnouncement(`${message}`);
    return message;
  }
  function fieldDescription(fieldName: CheckoutField, hintId?: string) {
    const ids = [];
    if (hintId) ids.push(hintId);
    if (fieldErrors[fieldName]) {
      const errorId = fieldName === "customerName"
        ? "commercial-customer-name-error"
        : fieldName === "customerPhone"
          ? "commercial-customer-phone-error"
          : `commercial-${fieldName}-error`;
      ids.push(errorId);
    }
    return ids.length ? ids.join(" ") : undefined;
  }
  function validateVisibleFields() {
    const errors: Partial<Record<CheckoutField, string>> = {};
    const customerName = document.querySelector<HTMLInputElement>("#commercial-customer-name")?.value ?? "";
    const customerPhone = document.querySelector<HTMLInputElement>("#commercial-customer-phone")?.value ?? "";
    if (!customerName.trim() || customerName.trim().length > 120 || /[\u0000-\u001f\u007f]/.test(customerName)) errors.customerName = "Ingresa tu nombre y apellido.";
    if (!customerPhone.trim() || customerPhone.trim().length > 30 || /[\u0000-\u001f\u007f]/.test(customerPhone)) errors.customerPhone = "Ingresa un teléfono válido.";
    if (!["pickup", "delivery", "envio_nacional"].includes(fulfillment)) errors.fulfillment = "Selecciona una forma de entrega.";
    if (!["bolivares", "binance", "efectivo"].includes(payment)) errors.payment = "Selecciona un método de pago.";
    if (payment === "efectivo" && fulfillment === "envio_nacional") errors.payment = "El pago en efectivo solo está disponible para retiro o delivery.";
    if (fulfillment === "delivery" && payment === "efectivo") {
      const tender = document.querySelector<HTMLInputElement>("#commercial-cash-tender")?.value ?? "";
      if (!tender.trim() || tender.trim().length > 200 || /[\u0000-\u001f\u007f]/.test(tender)) errors.cashTender = "Indica con qué billete o billetes vas a pagar.";
    }
    if (fulfillment !== "pickup") {
      if (!state || !Object.hasOwn(venezuelaMunicipalities, state) || fulfillment === "delivery" && state !== "Carabobo") errors.state = fulfillment === "delivery" ? "Selecciona Carabobo como estado." : "Selecciona un estado.";
      if (!municipality || !(venezuelaMunicipalities[state] ?? []).includes(municipality)) errors.municipality = "Selecciona un municipio.";
      const address = document.querySelector<HTMLTextAreaElement>("#commercial-address")?.value ?? "";
      if (!address.trim() || address.trim().length > 500 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(address)) errors.address = "Ingresa una dirección válida.";
    }
    setFieldErrors(errors);
    const first = (["customerName", "customerPhone", "fulfillment", "payment", "cashTender", "state", "municipality", "address"] as CheckoutField[]).find((fieldName) => errors[fieldName]);
    if (first) {
      setFieldAnnouncement(errors[first] ?? "");
      fieldRefs.current[first]?.focus();
    }
    return !first;
  }
  function navigate(saved: Extract<Session, { kind: "saved" }>, popup: Window | null) {
    if (!popup || popup.closed) { setError("Permite ventanas emergentes y pulsa Abrir WhatsApp; el carrito se conserva."); return false; }
    try { popup.location.replace(saved.whatsappUrl); } catch { setError("No se pudo abrir WhatsApp; el carrito se conserva."); return false; }
    if (!saved.cartHandled) {
      try { save(key, { ...saved, cartHandled: true }); }
      catch { setError("Revisa el carrito antes de iniciar otra solicitud."); return true; }
      if (!clear(saved.request.items)) {
        try { save(key, { ...saved, cartHandled: true, cartError: true }); } catch { /* El aviso también permanece en pantalla. */ }
        setError("No se pudo vaciar el carrito. Revísalo antes de continuar.");
      }
    }
    return true;
  }
  function popup() { try { return prepareCheckoutWindow(() => window.open("", "_blank")); } catch { return null; } }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || !siteKey || sessionError || session?.kind === "saved") return;
    if (!validateVisibleFields()) { setError("Revisa los datos marcados antes de continuar."); return; }
    if (!token) { setError("Completa la verificación de seguridad."); return; }
    if (!session && !rateAvailable) { setError("No hay tasa disponible para hoy."); return; }
    let pending = session;
    if (!pending) {
      const form = new FormData(event.currentTarget);
      const result = validateCommercialCheckout({ customerName: form.get("customerName"), customerPhone: form.get("customerPhone"), fulfillment, payment, cashTender, state, municipality, address: form.get("address"), items: items.map((item) => ({ kind: item.kind, id: item.selectionId, quantity: item.quantity })) });
      if ("error" in result) { setError(result.error); return; }
      const requestKey = Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) => byte.toString(16).padStart(2, "0")).join("");
      pending = { kind: "pending", key: requestKey, request: result.data };
      try { save(key, pending); } catch { setError("No se pudo guardar el reintento en esta pestaña."); return; }
    }
    inFlight.current = true; setBusy(true); setError("");
    const windowRef = popup();
    let navigated = false;
    try {
      const response = await fetch(mode === "test" ? "/api/checkout-commercial-test" : "/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: pending.key, request: pending.request, token }) });
      const result: unknown = await response.json();
      if (!result || typeof result !== "object" || Array.isArray(result)) throw new Error("Respuesta inválida.");
      const row = result as Record<string, unknown>;
      if (!response.ok) {
        if (row.definitive === true) save(key, null);
        setError(typeof row.error === "string" ? row.error : "No se pudo completar la solicitud.");
      } else {
        const saved = parse(JSON.stringify({ kind: "saved", orderId: row.orderId, whatsappUrl: row.whatsappUrl, request: pending.request, cartHandled: false }));
        if (!saved || saved.kind !== "saved") throw new Error("Respuesta inválida.");
        save(key, saved);
        navigated = navigate(saved, windowRef);
      }
    } catch { setError("No se pudo confirmar el resultado. Reintenta con la misma solicitud para evitar duplicados."); }
    finally { if (!navigated && windowRef && !windowRef.closed) windowRef.close(); inFlight.current = false; setBusy(false); setToken(""); setResetCount((value) => value + 1); }
  }
  if (!items.length && !session && !sessionError) return null;
  return <section className="mt-6 border-t border-[#e8e6e1] pt-5" aria-labelledby="commercial-checkout-title">
    <h3 id="commercial-checkout-title" className="text-lg font-semibold">Datos para tu pedido</h3>
    <p className="mt-2 text-sm text-[#5b5550]">{siteKey ? mode === "test" ? "Solicitud de prueba: no es una compra real." : "El vendedor confirmará precios y disponibilidad." : "Los pedidos todavía no están disponibles."}</p>
    {sessionError && <p role="alert" className="mt-3 text-sm text-red-700">{sessionError}</p>}
    {session?.kind === "saved" && siteKey ? <div className="mt-4 text-sm"><p>Solicitud guardada. Debes enviar el mensaje desde WhatsApp.</p>{session.cartError && <p role="alert" className="text-red-700">Revisa el carrito antes de iniciar otra solicitud.</p>}<button type="button" className="mt-3 min-h-11 font-semibold text-[#ff0126] underline" onClick={() => navigate(session, popup())}>Abrir WhatsApp</button><button type="button" className="ml-4 min-h-11 font-semibold text-[#ff0126] underline" onClick={() => { try { save(key, null); } catch { setError("No se pudo iniciar otra solicitud."); } }}>Iniciar otra solicitud</button></div> : <form onSubmit={submit} noValidate aria-label="Datos para tu pedido">
      <p aria-live="polite" className="sr-only">{fieldAnnouncement}</p>
      {session?.kind === "pending" && siteKey && <p role="status" className="mt-3 text-sm">El reintento conservará los datos de la solicitud anterior.</p>}
      <fieldset disabled={busy || !!session || !!sessionError} className="mt-4 grid gap-3">
        <div>
          <label htmlFor="commercial-customer-name" className="text-sm font-medium">Nombre y apellido</label>
          <input ref={(control) => setFieldRef("customerName", control)} id="commercial-customer-name" className={field} name="customerName" type="text" autoComplete="name" enterKeyHint="next" maxLength={120} required aria-invalid={fieldErrors.customerName ? "true" : "false"} aria-describedby={fieldDescription("customerName", "commercial-customer-name-help")} onBlur={(event) => validateField("customerName", event.currentTarget.value)} onChange={() => clearFieldError("customerName")} />
          <p id="commercial-customer-name-help" className="mt-1 text-xs text-[#5b5550]">Usa tu nombre y apellido.</p>
          {fieldErrors.customerName && <p id="commercial-customer-name-error" className={fieldError}>{fieldErrors.customerName}</p>}
        </div>
        <div>
          <label htmlFor="commercial-customer-phone" className="text-sm font-medium">Teléfono</label>
          <input ref={(control) => setFieldRef("customerPhone", control)} id="commercial-customer-phone" className={field} name="customerPhone" type="tel" autoComplete="tel" enterKeyHint="next" maxLength={30} required aria-invalid={fieldErrors.customerPhone ? "true" : "false"} aria-describedby={fieldDescription("customerPhone", "commercial-customer-phone-help")} onBlur={(event) => validateField("customerPhone", event.currentTarget.value)} onChange={() => clearFieldError("customerPhone")} />
          <p id="commercial-customer-phone-help" className="mt-1 text-xs text-[#5b5550]">Incluye el número con el que podamos contactarte.</p>
          {fieldErrors.customerPhone && <p id="commercial-customer-phone-error" className={fieldError}>{fieldErrors.customerPhone}</p>}
        </div>
        <div>
          <label htmlFor="commercial-fulfillment" className="text-sm font-medium">Método de entrega</label>
          <select ref={(control) => setFieldRef("fulfillment", control)} id="commercial-fulfillment" className={field} value={fulfillment} enterKeyHint="next" required aria-invalid={fieldErrors.fulfillment ? "true" : "false"} aria-describedby={fieldDescription("fulfillment")} onBlur={() => validateField("fulfillment", fulfillment)} onChange={(event) => { const value = event.target.value as CommercialCheckoutRequest["fulfillment"]; setFulfillment(value); clearFieldError("fulfillment"); if (value === "envio_nacional" && payment === "efectivo") { setPayment("binance"); setCashTender(""); } if (value === "delivery" && state !== "Carabobo") { setState("Carabobo"); setMunicipality(""); } }}><option value="pickup">Retiro en tienda</option><option value="delivery">Delivery</option><option value="envio_nacional">Envío nacional</option></select>
          {fieldErrors.fulfillment && <p id="commercial-fulfillment-error" className={fieldError}>{fieldErrors.fulfillment}</p>}
        </div>
        <div>
          <label htmlFor="commercial-payment" className="text-sm font-medium">Método de pago</label>
          <select ref={(control) => setFieldRef("payment", control)} id="commercial-payment" className={field} value={payment} enterKeyHint="next" required aria-invalid={fieldErrors.payment ? "true" : "false"} aria-describedby={fieldDescription("payment")} onBlur={() => validateField("payment", payment)} onChange={(event) => { const value = event.target.value as CommercialCheckoutRequest["payment"]; setPayment(value); clearFieldError("payment"); if (value !== "efectivo" || fulfillment !== "delivery") { setCashTender(""); clearFieldError("cashTender"); } }}><option value="bolivares">Bolívares</option><option value="binance">Binance</option>{fulfillment !== "envio_nacional" && <option value="efectivo">Efectivo</option>}</select>
          {fieldErrors.payment && <p id="commercial-payment-error" className={fieldError}>{fieldErrors.payment}</p>}
        </div>
        {fulfillment === "delivery" && payment === "efectivo" && <div>
          <label htmlFor="commercial-cash-tender" className="text-sm font-medium">¿Con qué billete o billetes vas a pagar? <span aria-hidden="true">*</span></label>
          <input ref={(control) => setFieldRef("cashTender", control)} id="commercial-cash-tender" name="cashTender" className={field} type="text" value={cashTender} autoComplete="off" enterKeyHint="next" maxLength={200} required placeholder="Ejemplo: 1 billete de $100" aria-invalid={fieldErrors.cashTender ? "true" : "false"} aria-describedby={fieldDescription("cashTender", "commercial-cash-tender-help")} onBlur={(event) => validateField("cashTender", event.currentTarget.value)} onChange={(event) => { setCashTender(event.currentTarget.value); clearFieldError("cashTender"); }} />
          <p id="commercial-cash-tender-help" className="mt-1 text-xs text-[#5b5550]">Indica la denominación o combinación para preparar tu vuelto.</p>
          {fieldErrors.cashTender && <p id="commercial-cashTender-error" className={fieldError}>{fieldErrors.cashTender}</p>}
        </div>}
        {fulfillment !== "pickup" && <>
          <div>
            <label htmlFor="commercial-state" className="text-sm font-medium">Estado</label>
            <select ref={(control) => setFieldRef("state", control)} id="commercial-state" className={field} value={state} autoComplete="address-level1" enterKeyHint="next" required aria-invalid={fieldErrors.state ? "true" : "false"} aria-describedby={fieldDescription("state", "commercial-state-help")} onBlur={() => validateField("state", state)} onChange={(event) => { setState(event.target.value); setMunicipality(""); clearFieldError("state"); clearFieldError("municipality"); }}>{fulfillment !== "delivery" && <option value="">Selecciona un estado</option>}{(fulfillment === "delivery" ? ["Carabobo"] : Object.keys(venezuelaMunicipalities).sort()).map((value) => <option key={value} value={value}>{value}</option>)}</select>
            <p id="commercial-state-help" className="mt-1 text-xs text-[#5b5550]">{fulfillment === "delivery" ? "El delivery está disponible únicamente en Carabobo." : "Selecciona el estado de entrega."}</p>
            {fieldErrors.state && <p id="commercial-state-error" className={fieldError}>{fieldErrors.state}</p>}
          </div>
          <div>
            <label htmlFor="commercial-municipality" className="text-sm font-medium">Municipio</label>
            <select ref={(control) => setFieldRef("municipality", control)} id="commercial-municipality" className={field} value={municipality} autoComplete="address-level2" enterKeyHint="next" required disabled={!state} aria-invalid={fieldErrors.municipality ? "true" : "false"} aria-describedby={fieldDescription("municipality", "commercial-municipality-help")} onBlur={() => validateField("municipality", municipality)} onChange={(event) => { setMunicipality(event.target.value); clearFieldError("municipality"); }}><option value="">Selecciona un municipio</option>{(venezuelaMunicipalities[state] ?? []).map((value) => <option key={value} value={value}>{value}</option>)}</select>
            <p id="commercial-municipality-help" className="mt-1 text-xs text-[#5b5550]">Selecciona el municipio correspondiente al estado.</p>
            {fieldErrors.municipality && <p id="commercial-municipality-error" className={fieldError}>{fieldErrors.municipality}</p>}
          </div>
          <div>
            <label htmlFor="commercial-address" className="text-sm font-medium">Dirección</label>
            <textarea ref={(control) => setFieldRef("address", control)} id="commercial-address" name="address" className={field} autoComplete="street-address" enterKeyHint="done" maxLength={500} required rows={3} aria-invalid={fieldErrors.address ? "true" : "false"} aria-describedby={fieldDescription("address", "commercial-address-help")} onBlur={(event) => validateField("address", event.currentTarget.value)} onChange={() => clearFieldError("address")} />
            <p id="commercial-address-help" className="mt-1 text-xs text-[#5b5550]">Incluye calle, casa o edificio, sector y punto de referencia.</p>
            {fieldErrors.address && <p id="commercial-address-error" className={fieldError}>{fieldErrors.address}</p>}
          </div>
          <p className="text-sm text-[#ff0126]">En pedidos mayores a $10, el delivery es gratis en San Diego, Naguanagua y Valencia, Carabobo.</p>
        </>}
      </fieldset>
      <p className="mt-4 text-sm text-[#5b5550]">El costo de delivery o envío se acuerda con el vendedor y no está incluido en el total.</p>
      {siteKey && cartOpen && <CheckoutTurnstile siteKey={siteKey} onToken={setToken} resetCount={resetCount} />}
      <button type="submit" enterKeyHint="send" disabled={!siteKey || busy || !!sessionError} className="mt-4 min-h-11 rounded-md bg-[#ff0126] px-4 font-semibold text-white disabled:opacity-50">{busy ? "Preparando WhatsApp…" : siteKey ? mode === "test" ? "Continuar a WhatsApp (prueba)" : "Continuar a WhatsApp" : "Envío de pedidos próximamente"}</button>
    </form>}
    {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
  </section>;
}