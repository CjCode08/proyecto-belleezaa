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
  shippingCostUsd: number;
  exchangeRate: number | null;
  items: { name: string; selection: string; quantity: number; totalUsd: number }[];
};
