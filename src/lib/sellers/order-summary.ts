export type SellerOrderSummary = {
  orderId: string;
  customerName: string;
  customerId: string;
  customerPhone: string;
  attentionChannel: "online" | "tienda";
  fulfillment: "pickup" | "delivery" | "envio_nacional";
  paymentMethod: "bolivares" | "binance" | "efectivo";
  state: string;
  municipality: string;
  address: string;
  cashTender: string;
  totalUsd: number;
  items: { name: string; selection: string; quantity: number; totalUsd: number }[];
};

const fulfillmentLabels = {
  pickup: "Retiro en tienda",
  delivery: "Delivery",
  envio_nacional: "Envio nacional",
};

const paymentLabels = {
  bolivares: "Bolivares",
  binance: "Binance",
  efectivo: "Efectivo en divisas",
};

export function buildSellerOrderSummary(order: SellerOrderSummary): string {
  const lines = [
    "BELLEEZAA",
    `ORD-${order.orderId.slice(0, 8).toUpperCase()}`,
    "",
    "DATOS DEL CLIENTE",
    `Nombre: ${order.customerName}`,
    `Cedula: ${order.customerId}`,
  ];
  if (order.customerPhone) lines.push(`Telefono: ${order.customerPhone}`);
  lines.push("", "ENTREGA Y PAGO", `Atencion: ${order.attentionChannel === "online" ? "Online" : "En tienda"}`, `Entrega: ${fulfillmentLabels[order.fulfillment]}`);
  if (order.fulfillment !== "pickup") {
    lines.push(`Estado: ${order.state}`, `Municipio: ${order.municipality}`, `Direccion: ${order.address}`);
  }
  lines.push(`Pago: ${paymentLabels[order.paymentMethod]}`);
  if (order.fulfillment === "delivery" && order.paymentMethod === "efectivo") {
    lines.push(`Cancela con: ${order.cashTender}`);
  }
  lines.push("", "PRODUCTOS");
  for (const item of order.items) {
    lines.push(`${item.quantity} x ${item.name} - ${item.selection}`, `Subtotal: $${item.totalUsd.toFixed(2)}`);
  }
  lines.push("", `Total estimado: $${order.totalUsd.toFixed(2)}`);
  if (order.fulfillment !== "pickup") lines.push("El costo de delivery o envio se acuerda con el vendedor y no esta incluido en el total.");
  if (order.fulfillment === "delivery" && order.totalUsd > 10 && ["San Diego", "Naguanagua", "Valencia"].includes(order.municipality)) {
    lines.push("Delivery gratis por compra mayor a $10.");
  }
  return lines.join("\n");
}
