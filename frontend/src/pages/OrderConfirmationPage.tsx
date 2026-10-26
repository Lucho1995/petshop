import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion, useReducedMotion } from "motion/react";
import toast from "react-hot-toast";
import {
  AlertTriangle,
  Check,
  ClipboardCheck,
  Copy,
  CreditCard,
  Home,
  Mail,
  Package,
  PackageCheck,
  Printer,
  Truck,
  XCircle,
} from "lucide-react";
import { ordersApi } from "@/api/orders";
import { paymentsApi } from "@/api/payments";
import { useAppSelector } from "@/store/hooks";
import Button from "@/components/ui/Button";
import { responsiveImage } from "@/utils/image";
import { riseIn, staggerContainer, useRevealInitial } from "@/utils/motion";
import { cn } from "@/utils/cn";
import type { Order } from "@/types";

const money = (value: string | number, currency = "ARS") =>
  new Intl.NumberFormat("es-AR", { style: "currency", currency, maximumFractionDigits: 2 }).format(Number(value));

const dateTime = (iso: string) =>
  new Intl.DateTimeFormat("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));

const STEPS = [
  { key: "pending", label: "Pedido recibido", icon: ClipboardCheck },
  { key: "confirmed", label: "Pago confirmado", icon: CreditCard },
  { key: "processing", label: "En preparación", icon: Package },
  { key: "shipped", label: "Enviado", icon: Truck },
  { key: "delivered", label: "Entregado", icon: Home },
];

const PAYMENT_STATUS: Record<string, string> = {
  pending: "Pendiente",
  processing: "En proceso",
  completed: "Aprobado",
  failed: "Rechazado",
  refunded: "Reintegrado",
};

type View = "preparing" | "verifying" | "awaiting" | "on_delivery" | "payment_cancelled" | "cancelled";

function viewFor(order: Order, params: URLSearchParams): View {
  if (order.status === "cancelled" || order.status === "refunded") return "cancelled";
  if (order.status !== "pending") return "preparing";
  if (params.get("cancel") === "true") return "payment_cancelled";
  if (params.get("success") === "true") return "verifying";
  if (order.payment?.code === "cash_on_delivery") return "on_delivery";
  return "awaiting";
}

const HEADLINES: Record<View, { title: (name: string) => string; text: (n: string) => string }> = {
  preparing: {
    title: (name) => `¡Gracias por tu compra${name ? `, ${name}` : ""}!`,
    text: (n) => `Tu pedido #${n} está siendo preparado. Te vamos a avisar cuando salga para tu domicilio.`,
  },
  verifying: {
    title: (name) => `¡Gracias por tu compra${name ? `, ${name}` : ""}!`,
    text: (n) => `Recibimos tu pedido #${n} y estamos confirmando el pago. Esto suele tardar unos segundos.`,
  },
  awaiting: {
    title: (name) => `¡Gracias por tu pedido${name ? `, ${name}` : ""}!`,
    text: (n) => `Registramos tu pedido #${n}. Lo empezamos a preparar en cuanto se acredite el pago.`,
  },
  on_delivery: {
    title: (name) => `¡Gracias por tu compra${name ? `, ${name}` : ""}!`,
    text: (n) => `Tu pedido #${n} está confirmado. Lo pagás en efectivo cuando lo recibas.`,
  },
  payment_cancelled: {
    title: () => "No se completó el pago",
    text: (n) => `Tu pedido #${n} quedó registrado pero todavía no está pago. Podés reintentarlo cuando quieras.`,
  },
  cancelled: {
    title: () => "Este pedido fue cancelado",
    text: (n) => `El pedido #${n} no se va a procesar. Si tenés dudas, revisá el detalle en Mis pedidos.`,
  },
};

function StatusIcon({ view }: { view: View }) {
  const reduce = useReducedMotion();
  const ok = view !== "payment_cancelled" && view !== "cancelled";
  const Icon = ok ? Check : view === "payment_cancelled" ? AlertTriangle : XCircle;
  return (
    <motion.div
      initial={reduce ? false : { scale: 0.6, opacity: 0 }}
      animate={{ scale: 1, opacity: 1, transition: { type: "spring", stiffness: 320, damping: 18 } }}
      className={cn(
        "mx-auto flex h-20 w-20 items-center justify-center rounded-full",
        ok ? "bg-primary-600 text-on-primary" : view === "payment_cancelled" ? "bg-tint-peach text-amber-600" : "bg-surface-700 text-red-500"
      )}
      aria-hidden="true"
    >
      <Icon className="h-10 w-10" strokeWidth={ok ? 3 : 2} />
    </motion.div>
  );
}

function Timeline({ status }: { status: string }) {
  const current = Math.max(0, STEPS.findIndex((s) => s.key === status));
  return (
    <ol className="flex flex-col gap-4 sm:grid sm:grid-cols-5 sm:gap-1" aria-label="Estado del pedido">
      {STEPS.map((step, i) => {
        const done = i <= current;
        const Icon = step.icon;
        return (
          <li
            key={step.key}
            className="relative flex items-center gap-3 sm:flex-col sm:gap-0 sm:text-center"
            aria-current={i === current ? "step" : undefined}
          >
            {i > 0 && (
              <span
                className={cn(
                  "absolute left-5 -top-4 h-4 w-0.5 -translate-x-1/2 sm:left-auto sm:right-1/2 sm:top-5 sm:h-0.5 sm:w-full sm:translate-x-0 sm:-translate-y-1/2",
                  i <= current ? "bg-primary-600" : "bg-surface-600"
                )}
                aria-hidden="true"
              />
            )}
            <span
              className={cn(
                "relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 transition",
                done ? "border-primary-600 bg-primary-600 text-on-primary" : "border-surface-600 bg-surface-800 text-gray-400"
              )}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className={cn("text-sm font-medium sm:mt-2", done ? "text-white" : "text-gray-400")}>
              {step.label}
              <span className="sr-only">{i < current ? " (completado)" : i === current ? " (actual)" : " (pendiente)"}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export default function OrderConfirmationPage() {
  const { orderId = "" } = useParams();
  const [searchParams] = useSearchParams();
  const user = useAppSelector((s) => s.auth.user);
  const revealInitial = useRevealInitial();
  const [retrying, setRetrying] = useState(false);

  const { data: order, isLoading, isError } = useQuery({
    queryKey: ["orders", orderId],
    queryFn: () => ordersApi.get(orderId).then((r) => r.data),
    // Right after paying, the payment webhook may still be in flight: poll
    // briefly (up to ~30 s) until the order leaves "pending".
    refetchInterval: (query) =>
      searchParams.get("success") === "true" &&
      query.state.data?.status === "pending" &&
      query.state.dataUpdateCount < 10
        ? 3000
        : false,
  });

  const copyNumber = async (n: string) => {
    try {
      await navigator.clipboard.writeText(n);
      toast.success("Número de pedido copiado");
    } catch {
      toast.error("No se pudo copiar");
    }
  };

  const retryPayment = () => {
    setRetrying(true);
    paymentsApi
      .create({ order_id: orderId, provider: "stripe", return_url: `${window.location.origin}/pedido-confirmado/${orderId}` })
      .then((res) => {
        if (res.data.redirect_url) window.location.href = res.data.redirect_url;
        else throw new Error("missing redirect");
      })
      .catch(() => {
        setRetrying(false);
        toast.error("No pudimos iniciar el pago. Intentá de nuevo en unos minutos.");
      });
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12" role="status">
        <span className="sr-only">Cargando tu pedido…</span>
        <div className="mx-auto h-20 w-20 animate-pulse rounded-full bg-surface-700" />
        <div className="mx-auto mt-6 h-8 w-80 max-w-full animate-pulse rounded-lg bg-surface-700" />
        <div className="mt-10 h-64 animate-pulse rounded-3xl bg-surface-700" />
      </div>
    );
  }

  if (isError || !order) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <XCircle className="mx-auto h-12 w-12 text-gray-400" aria-hidden="true" />
        <h1 className="mt-4 text-2xl font-bold text-white">No encontramos este pedido</h1>
        <p className="mt-2 text-gray-400">Puede que el enlace no sea correcto. Tus compras están en Mis pedidos.</p>
        <Link to="/orders" className="mt-6 inline-flex rounded-xl bg-primary-600 px-5 py-2.5 font-semibold text-on-primary hover:bg-primary-700">
          Ver mis pedidos
        </Link>
      </div>
    );
  }

  const view = viewFor(order, searchParams);
  const headline = HEADLINES[view];
  const address = order.shipping_address;
  const shipping = order.shipping_method;
  const itemCount = order.items.reduce((n, i) => n + i.quantity, 0);
  const discount = Number(order.discount_amount);

  return (
    <motion.div
      initial={revealInitial}
      animate="show"
      variants={staggerContainer(0.07)}
      className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8"
    >
      {/* Confirmation */}
      <motion.section variants={riseIn} className="text-center" aria-live="polite">
        <StatusIcon view={view} />
        <h1 className="mt-6 text-3xl font-bold text-white sm:text-4xl">{headline.title(user?.first_name ?? "")}</h1>
        <p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-gray-400 sm:text-lg">
          {headline.text(order.order_number)}
        </p>
        {view !== "cancelled" && user?.email && (
          <p className="mt-3 inline-flex items-center gap-2 text-sm text-gray-400">
            <Mail className="h-4 w-4" aria-hidden="true" /> Te enviamos el detalle a <strong className="text-gray-200">{user.email}</strong>
          </p>
        )}

        <div className="mx-auto mt-6 flex max-w-sm flex-col gap-3 sm:max-w-none sm:flex-row sm:justify-center print:hidden">
          {view === "payment_cancelled" ? (
            <Button size="lg" onClick={retryPayment} isLoading={retrying}>
              <CreditCard className="mr-2 h-5 w-5" aria-hidden="true" /> Pagar ahora
            </Button>
          ) : (
            <Link
              to={`/orders/${order.id}`}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary-600 px-6 py-3 font-semibold text-on-primary transition hover:bg-primary-700 active:scale-[0.98]"
            >
              <PackageCheck className="h-5 w-5" aria-hidden="true" /> Seguir mi pedido
            </Link>
          )}
          <Link
            to="/products"
            className="inline-flex items-center justify-center rounded-xl border border-surface-500 px-6 py-3 font-semibold text-gray-200 transition hover:border-primary-600 hover:text-primary-600"
          >
            Seguir comprando
          </Link>
        </div>
      </motion.section>

      {/* Key facts */}
      <motion.dl variants={riseIn} className="mt-10 grid grid-cols-2 gap-3 rounded-3xl bg-surface-900 p-4 sm:grid-cols-4 sm:p-6">
        <div className="col-span-2 rounded-2xl bg-surface-800 p-4 sm:col-span-1">
          <dt className="text-xs font-semibold uppercase tracking-wide text-gray-400">Pedido</dt>
          <dd className="mt-1 flex items-center gap-2 whitespace-nowrap font-semibold text-white">
            #{order.order_number}
            <button
              onClick={() => copyNumber(order.order_number)}
              aria-label="Copiar número de pedido"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 hover:bg-surface-700 hover:text-primary-600 print:hidden"
            >
              <Copy className="h-4 w-4" />
            </button>
          </dd>
        </div>
        <div className="col-span-2 rounded-2xl bg-surface-800 p-4 sm:col-span-1">
          <dt className="text-xs font-semibold uppercase tracking-wide text-gray-400">Fecha</dt>
          <dd className="mt-1 font-semibold text-white">{dateTime(order.created_at)}</dd>
        </div>
        <div className="rounded-2xl bg-surface-800 p-4">
          <dt className="text-xs font-semibold uppercase tracking-wide text-gray-400">Total</dt>
          <dd className="mt-1 font-semibold tabular-nums text-white">{money(order.total, order.currency)}</dd>
        </div>
        <div className="rounded-2xl bg-surface-800 p-4">
          <dt className="text-xs font-semibold uppercase tracking-wide text-gray-400">Pago</dt>
          <dd className="mt-1 font-semibold text-white">
            {order.payment?.method ?? "—"}
            {order.payment?.status && (
              <span className="block text-sm font-normal text-gray-400">{PAYMENT_STATUS[order.payment.status] ?? order.payment.status}</span>
            )}
          </dd>
        </div>
      </motion.dl>

      {/* Progress */}
      {view !== "cancelled" && (
        <motion.section variants={riseIn} className="mt-6 rounded-3xl border border-surface-600 bg-surface-800 p-6" aria-labelledby="progress-title">
          <h2 id="progress-title" className="mb-6 text-lg font-semibold text-white">Seguimiento</h2>
          <Timeline status={order.status} />
        </motion.section>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        {/* Items + totals */}
        <motion.section variants={riseIn} className="rounded-3xl border border-surface-600 bg-surface-800 p-6 lg:col-span-3" aria-labelledby="items-title">
          <h2 id="items-title" className="text-lg font-semibold text-white">
            Tu compra <span className="font-normal text-gray-400">({itemCount} {itemCount === 1 ? "producto" : "productos"})</span>
          </h2>
          <ul className="mt-4 divide-y divide-surface-700">
            {order.items.map((item) => {
              const img = item.image_url ? responsiveImage(item.image_url, [96, 160]) : null;
              return (
                <li key={item.id} className="flex items-start gap-4 py-4 sm:items-center">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-surface-700">
                    {img ? (
                      <img {...img} sizes="64px" alt="" width={64} height={64} loading="lazy" className="h-full w-full object-cover" />
                    ) : (
                      <Package className="m-4 h-8 w-8 text-gray-400" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-white">{item.product_name}</p>
                    <p className="text-sm text-gray-400">
                      {item.variant_name} · {item.quantity} × {money(item.unit_price, order.currency)}
                    </p>
                    <p className="mt-1 font-semibold tabular-nums text-white sm:hidden">{money(item.subtotal, order.currency)}</p>
                  </div>
                  <p className="hidden font-semibold tabular-nums text-white sm:block">{money(item.subtotal, order.currency)}</p>
                </li>
              );
            })}
          </ul>
          <dl className="mt-2 space-y-2 border-t border-surface-600 pt-4 text-sm">
            <div className="flex justify-between text-gray-300"><dt>Subtotal</dt><dd className="tabular-nums">{money(order.subtotal, order.currency)}</dd></div>
            <div className="flex justify-between text-gray-300">
              <dt>Envío</dt>
              <dd className="tabular-nums">{Number(order.shipping_cost) === 0 ? "Gratis" : money(order.shipping_cost, order.currency)}</dd>
            </div>
            <div className="flex justify-between text-gray-300"><dt>Impuestos</dt><dd className="tabular-nums">{money(order.tax_amount, order.currency)}</dd></div>
            {discount > 0 && (
              <div className="flex justify-between text-primary-600"><dt>Descuento</dt><dd className="tabular-nums">−{money(discount, order.currency)}</dd></div>
            )}
            <div className="flex justify-between border-t border-surface-600 pt-3 text-base font-bold text-white">
              <dt>Total</dt><dd className="tabular-nums">{money(order.total, order.currency)}</dd>
            </div>
          </dl>
        </motion.section>

        {/* Delivery & next steps */}
        <div className="space-y-6 lg:col-span-2">
          <motion.section variants={riseIn} className="rounded-3xl bg-tint-mint p-6" aria-labelledby="ship-title">
            <h2 id="ship-title" className="flex items-center gap-2 text-lg font-semibold text-white">
              <Truck className="h-5 w-5 text-primary-600" aria-hidden="true" /> Envío
            </h2>
            {address ? (
              <address className="mt-3 text-[15px] not-italic leading-relaxed text-gray-300">
                {address.street} {address.number}
                {address.floor ? `, piso ${address.floor}` : ""}
                {address.apartment ? ` ${address.apartment}` : ""}
                <br />
                {address.city}, {address.state} ({address.zip_code})
              </address>
            ) : (
              <p className="mt-3 text-sm text-gray-400">Sin dirección de envío.</p>
            )}
            {shipping && (
              <p className="mt-3 text-sm text-gray-300">
                <strong className="text-white">{shipping.name}</strong>
                <br />
                Llega en {shipping.estimated_days_min}
                {shipping.estimated_days_max !== shipping.estimated_days_min ? ` a ${shipping.estimated_days_max}` : ""} días hábiles
                desde que se despacha.
              </p>
            )}
          </motion.section>

          <motion.section variants={riseIn} className="rounded-3xl border border-surface-600 bg-surface-800 p-6" aria-labelledby="next-title">
            <h2 id="next-title" className="text-lg font-semibold text-white">¿Qué sigue?</h2>
            <ul className="mt-3 space-y-3 text-sm leading-relaxed text-gray-300">
              <li className="flex gap-3">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" aria-hidden="true" />
                <span>Vas a recibir un email con cada cambio de estado del pedido.</span>
              </li>
              <li className="flex gap-3">
                <PackageCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" aria-hidden="true" />
                <span>
                  Podés ver el seguimiento en cualquier momento desde{" "}
                  <Link to="/orders" className="font-semibold text-primary-600 hover:underline">Mis pedidos</Link>.
                </span>
              </li>
            </ul>
            <button
              onClick={() => window.print()}
              className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-gray-300 hover:text-primary-600 print:hidden"
            >
              <Printer className="h-4 w-4" aria-hidden="true" /> Imprimir comprobante
            </button>
          </motion.section>
        </div>
      </div>
    </motion.div>
  );
}
