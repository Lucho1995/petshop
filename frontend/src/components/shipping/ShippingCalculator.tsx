import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { Building2, Home, Store, Truck } from "lucide-react";
import { shippingApi } from "@/api/shipping";
import { PROVINCES, daysLabel } from "@/utils/shipping";
import { formatMoney } from "@/utils/orders";
import { cn } from "@/utils/cn";
import type { DeliveryType, ShippingQuoteResponse } from "@/types";


const ICON: Record<DeliveryType, typeof Home> = { home: Home, branch: Building2, store: Store };
const STORAGE_KEY = "petshop-shipping-destination";

function remembered(): { postal_code: string; province: string } {
  try {
    return { postal_code: "", province: "", ...JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") };
  } catch {
    return { postal_code: "", province: "" };
  }
}

/** "Calculá el envío" on the product page: postal code + province -> options and prices. */
export default function ShippingCalculator({ variantId, quantity }: { variantId: string | undefined; quantity: number }) {
  const [dest, setDest] = useState(remembered);
  const [error, setError] = useState<string | null>(null);

  const quote = useMutation({
    mutationFn: () =>
      shippingApi.quote({ postal_code: dest.postal_code.trim().toUpperCase(), province: dest.province || null,
                          items: [{ variant_id: variantId!, quantity }] }).then((r) => r.data),
    onSuccess: () => {
      setError(null);
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(dest)); } catch { /* private mode */ }
    },
    onError: (err) => setError(
      isAxiosError(err) && err.response?.status === 422 ? "Revisá el código postal (ej.: 1425 o C1425ABC)."
        : isAxiosError(err) && err.response?.status === 429 ? "Demasiadas consultas seguidas. Esperá un momento."
        : "No pudimos calcular el envío. Probá de nuevo."
    ),
  });

  const data: ShippingQuoteResponse | undefined = quote.data;
  const options = data?.groups[0]?.options ?? [];

  return (
    <section className="mt-6 rounded-lg border border-surface-600 bg-surface-800 p-4" aria-labelledby="ship-calc-title">
      <h2 id="ship-calc-title" className="flex items-center gap-2 text-sm font-medium text-gray-200">
        <Truck className="h-5 w-5 text-primary-600" aria-hidden="true" /> Calculá el envío
      </h2>
      <form
        className="mt-3 grid gap-2 sm:grid-cols-[8rem_1fr_auto]"
        onSubmit={(e) => { e.preventDefault(); if (variantId && dest.postal_code.trim()) quote.mutate(); }}
      >
        <label className="sr-only" htmlFor="calc-cp">Código postal</label>
        <input id="calc-cp" inputMode="text" autoComplete="postal-code" placeholder="Cód. postal" maxLength={8}
          value={dest.postal_code} onChange={(e) => setDest({ ...dest, postal_code: e.target.value })}
          className="rounded-lg border border-surface-500 bg-surface-900 px-3 py-2 text-sm text-gray-200 focus:outline-none focus:ring-2 focus:ring-primary-500" />
        <label className="sr-only" htmlFor="calc-prov">Provincia</label>
        <select id="calc-prov" value={dest.province} onChange={(e) => setDest({ ...dest, province: e.target.value })}
          className="rounded-lg border border-surface-500 bg-surface-900 px-3 py-2 text-sm text-gray-200 focus:outline-none focus:ring-2 focus:ring-primary-500">
          <option value="">Provincia</option>
          {PROVINCES.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <button type="submit" disabled={!variantId || !dest.postal_code.trim() || quote.isPending}
          className="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-on-primary transition hover:bg-primary-700 disabled:opacity-50">
          {quote.isPending ? "Calculando…" : "Calcular"}
        </button>
      </form>
      <a href="https://www.correoargentino.com.ar/formularios/cpa" target="_blank" rel="noopener noreferrer"
        className="mt-1 inline-block text-xs text-gray-500 underline hover:text-gray-300">No sé mi código postal</a>

      {error && <p className="mt-3 text-sm text-red-500" role="alert">{error}</p>}
      {data && (
        <div className="mt-3" aria-live="polite">
          {options.length === 0 ? (
            <p className="text-sm text-gray-400">No hay envíos disponibles a ese código postal.</p>
          ) : (
            <ul className="divide-y divide-surface-700">
              {options.map((o) => {
                const Icon = ICON[o.delivery_type];
                const free = Number(o.price) === 0;
                return (
                  <li key={o.method_id} className="flex items-center justify-between gap-3 py-2">
                    <span className="flex min-w-0 items-center gap-2">
                      <Icon className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
                      <span className="min-w-0">
                        <span className="block text-sm text-gray-200">{o.name}</span>
                        <span className="block text-xs text-gray-500">{daysLabel(o)}</span>
                      </span>
                    </span>
                    <span className={cn("shrink-0 text-sm font-semibold", free ? "text-green-500" : "text-gray-200")}>
                      {free ? "Gratis" : formatMoney(o.price)}
                      {o.estimated && !free && <span className="block text-right text-[11px] font-normal text-gray-500">estimado</span>}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
