export const ORDER_STATUS: Record<string, { label: string; color: string }> = {
  pending: { label: "Pendiente", color: "bg-yellow-100 text-yellow-800" },
  confirmed: { label: "Confirmado", color: "bg-blue-100 text-blue-800" },
  processing: { label: "Procesando", color: "bg-blue-100 text-blue-800" },
  shipped: { label: "Enviado", color: "bg-purple-100 text-purple-800" },
  delivered: { label: "Entregado", color: "bg-green-100 text-green-800" },
  cancelled: { label: "Cancelado", color: "bg-red-100 text-red-800" },
  refunded: { label: "Reembolsado", color: "bg-gray-100 text-gray-800" },
};

export const orderStatus = (status: string) =>
  ORDER_STATUS[status] ?? { label: status, color: "bg-gray-100 text-gray-800" };

export const formatMoney = (value: string | number, currency = "ARS") =>
  new Intl.NumberFormat("es-AR", { style: "currency", currency, maximumFractionDigits: 2 }).format(Number(value));

export const formatOrderDate = (iso: string) =>
  new Intl.DateTimeFormat("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));

/** Admin status tones (always rendered with the label, never color alone). */
export const ORDER_TONE: Record<string, "warning" | "info" | "violet" | "success" | "danger" | "neutral"> = {
  pending: "warning",
  confirmed: "info",
  processing: "info",
  shipped: "violet",
  delivered: "success",
  cancelled: "danger",
  refunded: "neutral",
};

export const ORDER_STATUS_ORDER = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled", "refunded"];

/** Short money for headline figures, e.g. "$ 725,5 mil". */
export const formatMoneyCompact = (value: number, currency = "ARS") =>
  new Intl.NumberFormat("es-AR", { style: "currency", currency, notation: "compact", maximumFractionDigits: 1 }).format(value);

/** Compact number for axis ticks and short labels, e.g. "725,5 k". */
export const compact = (n: number) =>
  new Intl.NumberFormat("es-AR", { notation: "compact", maximumFractionDigits: 1 }).format(n);
