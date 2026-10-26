import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Check, Copy, Gift, Sparkles, Ticket } from "lucide-react";
import { promotionsApi } from "@/api/promotions";
import { promoConditions, promoHeadline } from "@/utils/promotions";
import { cn } from "@/utils/cn";
import type { PromotionSummary, WalletCoupon, WalletStatus } from "@/types";

const STATUS: Record<WalletStatus, { label: string; className: string }> = {
  available: { label: "Disponible", className: "bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-300" },
  used: { label: "Usado", className: "bg-surface-700 text-gray-300" },
  expired: { label: "Vencido", className: "bg-surface-700 text-gray-300" },
  exhausted: { label: "Agotado", className: "bg-surface-700 text-gray-300" },
  upcoming: { label: "Próximamente", className: "bg-blue-100 text-blue-800 dark:bg-blue-500/15 dark:text-blue-300" },
  not_eligible: { label: "No disponible", className: "bg-surface-700 text-gray-300" },
  inactive: { label: "Deshabilitado", className: "bg-surface-700 text-gray-300" },
};

const until = (iso: string) =>
  new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Argentina/Buenos_Aires" }).format(new Date(iso));

function Conditions({ promo }: { promo: PromotionSummary }) {
  return (
    <ul className="mt-3 space-y-1 text-sm text-gray-400">
      {promoConditions(promo).map((c) => (
        <li key={c} className="flex gap-2">
          <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" aria-hidden="true" />
          {c}
        </li>
      ))}
    </ul>
  );
}

function CouponCard({ coupon }: { coupon: WalletCoupon }) {
  const [copied, setCopied] = useState(false);
  const usable = coupon.status === "available";
  const status = STATUS[coupon.status];

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(coupon.code);
      setCopied(true);
      toast.success("Código copiado. Pegalo en el checkout.");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("No se pudo copiar el código");
    }
  };

  return (
    <li className={cn("flex overflow-hidden rounded-2xl border border-surface-600 bg-surface-800", !usable && "opacity-70")}>
      {/* Ticket stub */}
      <div className={cn("flex w-28 shrink-0 flex-col items-center justify-center gap-1 border-r border-dashed border-surface-500 p-3 text-center sm:w-36", usable ? "bg-tint-mint" : "bg-surface-700")}>
        <Ticket className={cn("h-6 w-6", usable ? "text-primary-600" : "text-gray-400")} aria-hidden="true" />
        <p className={cn("font-display text-lg font-bold leading-tight", usable ? "text-primary-600" : "text-gray-300")}>
          {promoHeadline(coupon.promotion)}
        </p>
      </div>
      <div className="min-w-0 flex-1 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="font-semibold text-white">{coupon.promotion.name}</h3>
            {coupon.promotion.description && <p className="mt-0.5 text-sm text-gray-400">{coupon.promotion.description}</p>}
          </div>
          <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", status.className)}>{status.label}</span>
        </div>
        <Conditions promo={coupon.promotion} />
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <code className="rounded-lg border border-dashed border-surface-500 px-3 py-1.5 font-mono text-sm font-bold tracking-wider text-white">
            {coupon.code}
          </code>
          {usable && (
            <button
              onClick={copy}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold text-primary-600 transition hover:bg-surface-700"
            >
              {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
              {copied ? "Copiado" : "Copiar código"}
            </button>
          )}
          <span className="text-xs text-gray-400">
            {coupon.status === "expired" ? "Venció" : "Vence"} el {until(coupon.valid_until)}
            {usable && coupon.uses_left != null && ` · ${coupon.uses_left} ${coupon.uses_left === 1 ? "uso disponible" : "usos disponibles"}`}
            {coupon.personal && " · Exclusivo para vos"}
          </span>
        </div>
      </div>
    </li>
  );
}

export default function MyCouponsPage() {
  const [tab, setTab] = useState<"available" | "history">("available");
  const { data, isLoading, isError } = useQuery({
    queryKey: ["promotions", "wallet"],
    queryFn: () => promotionsApi.wallet().then((r) => r.data),
  });

  const available = data?.coupons.filter((c) => c.status === "available" || c.status === "upcoming") ?? [];
  const history = data?.coupons.filter((c) => !(c.status === "available" || c.status === "upcoming")) ?? [];
  const list = tab === "available" ? available : history;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Mis cupones</h1>
          <p className="mt-1 text-sm text-gray-400">Copiá el código y pegalo en el checkout para obtener el descuento.</p>
        </div>
        <Link to="/products" className="text-sm font-semibold text-primary-600 hover:underline">Ir a la tienda</Link>
      </div>

      <div className="mb-6 flex gap-1 border-b border-surface-600" role="tablist">
        {(
          [
            ["available", `Disponibles${data ? ` (${available.length})` : ""}`],
            ["history", "Usados y vencidos"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            role="tab"
            aria-selected={tab === value}
            onClick={() => setTab(value)}
            className={cn(
              "-mb-px border-b-2 px-4 py-2 text-sm font-medium transition",
              tab === value ? "border-primary-600 text-primary-600" : "border-transparent text-gray-400 hover:text-white"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {isLoading && (
        <div className="space-y-3">
          {Array.from({ length: 2 }).map((_, i) => <div key={i} className="h-36 animate-pulse rounded-2xl bg-surface-700" />)}
        </div>
      )}
      {isError && <p className="text-red-500">No pudimos cargar tus cupones. Intentá de nuevo más tarde.</p>}

      {data && list.length === 0 && (
        <div className="rounded-2xl border border-dashed border-surface-600 p-10 text-center">
          <Gift className="mx-auto h-10 w-10 text-gray-400" aria-hidden="true" />
          <p className="mt-3 text-gray-300">
            {tab === "available" ? "No tenés cupones disponibles por ahora." : "Todavía no usaste cupones."}
          </p>
        </div>
      )}

      <ul className="space-y-3">
        {list.map((c) => <CouponCard key={c.code} coupon={c} />)}
      </ul>

      {data && data.automatic.length > 0 && (
        <section className="mt-12" aria-labelledby="auto-title">
          <h2 id="auto-title" className="flex items-center gap-2 text-lg font-semibold text-white">
            <Sparkles className="h-5 w-5 text-primary-600" aria-hidden="true" /> Promociones vigentes
          </h2>
          <p className="mb-4 text-sm text-gray-400">Se aplican solas en el checkout, sin código.</p>
          <ul className="grid gap-3 sm:grid-cols-2">
            {data.automatic.map((p) => (
              <li key={p.id} className="rounded-2xl bg-tint-mint p-5">
                <p className="font-display text-xl font-bold text-primary-600">{promoHeadline(p)}</p>
                <h3 className="mt-1 font-semibold text-white">{p.name}</h3>
                <Conditions promo={p} />
                <p className="mt-3 text-xs text-gray-400">Hasta el {until(p.end_date)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
