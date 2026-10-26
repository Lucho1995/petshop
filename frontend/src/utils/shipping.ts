import type { DeliveryType, ShippingOption } from "@/types";

/** Argentine provinces, as stored in addresses and store origins. */
export const PROVINCES = [
  "Ciudad Autónoma de Buenos Aires", "Buenos Aires", "Catamarca", "Chaco", "Chubut", "Córdoba", "Corrientes",
  "Entre Ríos", "Formosa", "Jujuy", "La Pampa", "La Rioja", "Mendoza", "Misiones", "Neuquén", "Río Negro", "Salta",
  "San Juan", "San Luis", "Santa Cruz", "Santa Fe", "Santiago del Estero", "Tierra del Fuego", "Tucumán",
];

export const DELIVERY_LABELS: Record<DeliveryType, string> = {
  home: "A domicilio",
  branch: "Retiro en sucursal del correo",
  store: "Retiro en la tienda",
};

export function daysLabel(o: Pick<ShippingOption, "days_min" | "days_max" | "delivery_type">) {
  if (o.days_min == null && o.days_max == null) return null;
  if (o.days_min === 0 && o.delivery_type !== "store") {
    return !o.days_max ? "Llega en el día" : o.days_max === 1 ? "Llega hoy o el próximo día hábil" : `Llega en hasta ${o.days_max} días hábiles`;
  }
  const range = o.days_min === o.days_max || o.days_max == null ? `${o.days_min}` : `${o.days_min} a ${o.days_max}`;
  return o.delivery_type === "store" ? `Listo para retirar en ${range} días hábiles` : `Llega en ${range} días hábiles`;
}
