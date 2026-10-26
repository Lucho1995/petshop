import { isAxiosError } from "axios";
import type { PromotionKind, PromotionSummary } from "@/types";
import { petTypeLabel } from "@/utils/appointments";
import { formatMoney } from "@/utils/orders";

export const KIND_LABELS: Record<PromotionKind, string> = {
  percentage: "Porcentaje de descuento",
  fixed: "Monto fijo de descuento",
  free_shipping: "Envío gratis",
  buy_x_pay_y: "Llevá X, pagá Y (3x2, 2x1…)",
  nth_unit: "Descuento en la N-ésima unidad",
  volume: "Descuento por cantidad",
};

type PromoLike = Pick<
  PromotionSummary,
  "kind" | "discount_value" | "buy_quantity" | "pay_quantity" | "tiers"
>;

const num = (v: string | number) => Number(v).toLocaleString("es-AR", { maximumFractionDigits: 2 });

/** Short headline: "15% OFF", "3x2", "2da al 50%", "Envío gratis"... */
export function promoHeadline(p: PromoLike): string {
  switch (p.kind) {
    case "percentage":
      return `${num(p.discount_value)}% OFF`;
    case "fixed":
      return `${formatMoney(p.discount_value)} OFF`;
    case "free_shipping":
      return "Envío gratis";
    case "buy_x_pay_y":
      return `${p.buy_quantity}x${p.pay_quantity}`;
    case "nth_unit":
      return `${p.buy_quantity}ª unidad al ${num(p.discount_value)}% OFF`;
    case "volume": {
      const best = Math.max(...(p.tiers ?? []).map((t) => t.percent), 0);
      return `Hasta ${num(best)}% OFF por cantidad`;
    }
  }
}

const SCOPE_PREFIX: Record<string, string> = {
  products: "Productos",
  categories: "Categorías",
  stores: "Tiendas",
  pet_types: "Mascotas",
};

/** Human-readable conditions for a promotion. */
export function promoConditions(p: PromotionSummary): string[] {
  const out: string[] = [];
  if (p.applies_to !== "all" && p.target_names.length) {
    const names = p.applies_to === "pet_types" ? p.target_names.map(petTypeLabel) : p.target_names;
    out.push(`${SCOPE_PREFIX[p.applies_to]}: ${names.join(", ")}`);
  } else {
    out.push("Válido en toda la tienda");
  }
  if (p.kind === "volume") {
    out.push(
      [...p.tiers]
        .sort((a, b) => a.min_quantity - b.min_quantity)
        .map((t) => `${t.min_quantity}+ unidades: ${num(t.percent)}% OFF`)
        .join(" · ")
    );
  }
  if ((p.kind === "buy_x_pay_y" || p.kind === "nth_unit") && p.same_product_only) out.push("Unidades del mismo producto");
  if (p.kind === "buy_x_pay_y") out.push("Se descuentan las unidades de menor precio");
  if (Number(p.min_purchase) > 0) out.push(`Compra mínima ${formatMoney(p.min_purchase)}`);
  if (p.min_quantity > 0) out.push(`Mínimo ${p.min_quantity} unidades`);
  if (p.max_discount) out.push(`Tope de descuento ${formatMoney(p.max_discount)}`);
  if (p.first_purchase_only) out.push("Solo para tu primera compra");
  return out;
}

const COUPON_REASONS: Record<string, string> = {
  not_found: "Ese cupón no existe. Revisá que esté bien escrito.",
  inactive: "Ese cupón no está habilitado.",
  expired: "El cupón está vencido.",
  not_started: "La promoción de este cupón todavía no empezó.",
  exhausted: "El cupón ya alcanzó su límite de usos.",
  already_used: "Ya usaste este cupón.",
  first_purchase_only: "Este cupón es solo para la primera compra.",
  min_purchase: "Tu compra no alcanza el monto mínimo del cupón.",
  min_quantity: "Agregá más unidades para usar este cupón.",
  not_applicable: "Ningún producto del carrito participa de este cupón.",
  no_shipping_cost: "Elegí un método de envío con costo para usar este cupón.",
};

export const couponReasonText = (reason?: string | null) =>
  (reason && COUPON_REASONS[reason]) || "No pudimos aplicar el cupón.";

/** Spanish message for a failed coupon request. */
export function couponErrorFromApi(err: unknown): string {
  if (isAxiosError(err)) return couponReasonText(err.response?.data?.details?.reason);
  return couponReasonText(null);
}
