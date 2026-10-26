import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  CalendarClock,
  DollarSign,
  Package,
  ShoppingCart,
  Store,
  UserCheck,
  Users,
} from "lucide-react";
import { adminApi } from "@/api/admin";
import {
  Badge,
  PageHeader,
  Panel,
  TableEmpty,
  TableSkeleton,
} from "@/components/admin/ui";
import { table } from "@/components/admin/styles";
import { BarList, StatCard, TrendChart } from "@/components/admin/charts";
import { ORDER_STATUS, ORDER_STATUS_ORDER, ORDER_TONE, formatMoney, formatMoneyCompact, formatOrderDate } from "@/utils/orders";
import { cn } from "@/utils/cn";

interface DashboardStats {
  total_users: number;
  total_products: number;
  total_orders: number;
  total_stores: number;
  total_sellers: number;
  pending_sellers: number;
  revenue: number;
  orders_by_status: Record<string, number>;
  sales_by_day: { date: string; orders: number; revenue: number }[];
  appointments_today: number;
  appointments_upcoming: number;
}

interface AdminOrder {
  id: string;
  order_number: string;
  status: string;
  total: string;
  user_email: string | null;
  user_name: string | null;
  created_at: string;
}

const dayLabel = (iso: string) =>
  new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));

type Metric = "revenue" | "orders";

export default function DashboardPage() {
  const [metric, setMetric] = useState<Metric>("revenue");

  const { data: stats, isLoading, isError } = useQuery<DashboardStats>({
    queryKey: ["admin", "dashboard"],
    queryFn: () => adminApi.dashboard().then((r) => r.data),
  });

  const { data: recentOrders, isLoading: ordersLoading } = useQuery({
    queryKey: ["admin", "dashboard", "recent-orders"],
    queryFn: () => adminApi.listOrders({ page: 1, per_page: 6 }).then((r) => r.data),
  });

  const series = stats?.sales_by_day ?? [];
  const revenue14 = series.reduce((s, d) => s + d.revenue, 0);
  const orders14 = series.reduce((s, d) => s + d.orders, 0);

  const statusItems = ORDER_STATUS_ORDER.filter((s) => stats?.orders_by_status[s]).map((s) => ({
    key: s,
    value: stats!.orders_by_status[s]!,
    label: <Badge tone={ORDER_TONE[s]}>{ORDER_STATUS[s]?.label ?? s}</Badge>,
  }));

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Resumen de la tienda y la veterinaria."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              to="/home"
              className="inline-flex items-center gap-1.5 rounded-xl border border-surface-500 px-4 py-2.5 text-sm font-semibold text-gray-200 transition hover:border-primary-600 hover:text-primary-600"
            >
              <Store className="h-4 w-4" aria-hidden="true" /> Ir a la tienda
            </Link>
            <Link
              to="/admin/orders"
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-on-primary transition hover:bg-primary-700"
            >
              Ver pedidos <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        }
      />

      {isError && (
        <p className="mb-6 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-500">
          No pudimos cargar las métricas. Recargá la página para intentar de nuevo.
        </p>
      )}

      {/* KPI row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {isLoading || !stats ? (
          Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-32 animate-pulse rounded-2xl bg-surface-700" />)
        ) : (
          <>
            <StatCard
              label="Ingresos"
              icon={DollarSign}
              value={formatMoneyCompact(stats.revenue)}
              hint={`${formatMoney(stats.revenue)} en total · ${formatMoneyCompact(revenue14)} en 14 días`}
              trend={series.map((d) => d.revenue)}
            />
            <StatCard
              label="Pedidos"
              icon={ShoppingCart}
              value={stats.total_orders.toLocaleString("es-AR")}
              hint={`${orders14} en los últimos 14 días`}
              trend={series.map((d) => d.orders)}
              to="/admin/orders"
            />
            <StatCard
              label="Turnos de hoy"
              icon={CalendarClock}
              value={stats.appointments_today}
              hint={`${stats.appointments_upcoming} próximos confirmados`}
              to="/admin/appointments"
            />
            <StatCard
              label="Usuarios"
              icon={Users}
              value={stats.total_users.toLocaleString("es-AR")}
              hint="Cuentas registradas"
              to="/admin/users"
            />
          </>
        )}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        {/* Trend */}
        <Panel
          className="xl:col-span-2"
          title={metric === "revenue" ? "Ingresos por día" : "Pedidos por día"}
          description="Últimos 14 días · ingresos de pedidos pagos"
          actions={
            <div className="flex rounded-lg border border-surface-600 p-0.5" role="group" aria-label="Métrica">
              {(
                [
                  ["revenue", "Ingresos"],
                  ["orders", "Pedidos"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  onClick={() => setMetric(value)}
                  aria-pressed={metric === value}
                  className={cn(
                    "rounded-md px-3 py-1 text-xs font-semibold transition",
                    metric === value ? "bg-surface-700 text-white" : "text-gray-400 hover:text-white"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          }
        >
          {isLoading ? (
            <div className="h-[220px] animate-pulse rounded-xl bg-surface-700" />
          ) : (
            <TrendChart
              ariaLabel={metric === "revenue" ? "Ingresos por día en los últimos 14 días" : "Pedidos por día en los últimos 14 días"}
              format={(n) => (metric === "revenue" ? formatMoney(n) : `${n} ${n === 1 ? "pedido" : "pedidos"}`)}
              data={series.map((d) => ({
                label: dayLabel(d.date),
                value: metric === "revenue" ? d.revenue : d.orders,
                extra: metric === "revenue" ? [["Pedidos", String(d.orders)]] : [["Ingresos", formatMoney(d.revenue)]],
              }))}
            />
          )}
        </Panel>

        {/* Orders by status */}
        <Panel title="Pedidos por estado" description={stats ? `${stats.total_orders} pedidos en total` : undefined}>
          {isLoading ? (
            <div className="h-48 animate-pulse rounded-xl bg-surface-700" />
          ) : statusItems.length ? (
            <BarList items={statusItems} />
          ) : (
            <p className="text-sm text-gray-400">Todavía no hay pedidos.</p>
          )}
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        {/* Recent orders */}
        <Panel
          className="xl:col-span-2"
          bodyClassName="p-0"
          title="Últimos pedidos"
          actions={
            <Link to="/admin/orders" className="text-sm font-semibold text-primary-600 hover:underline">
              Ver todos
            </Link>
          }
        >
          <div className="overflow-x-auto">
            <table className={table.table}>
              <thead className={table.thead}>
                <tr>
                  <th scope="col" className={table.th}>Pedido</th>
                  <th scope="col" className={table.th}>Cliente</th>
                  <th scope="col" className={table.th}>Estado</th>
                  <th scope="col" className={table.thRight}>Total</th>
                </tr>
              </thead>
              <tbody className={table.tbody}>
                {ordersLoading && <TableSkeleton cols={4} rows={4} />}
                {recentOrders?.items?.length === 0 && <TableEmpty cols={4}>Todavía no hay pedidos.</TableEmpty>}
                {recentOrders?.items?.map((order: AdminOrder) => (
                  <tr key={order.id} className={table.tr}>
                    <td className={table.td}>
                      <p className="font-semibold text-white">#{order.order_number}</p>
                      <p className="text-xs text-gray-400">{formatOrderDate(order.created_at)}</p>
                    </td>
                    <td className={table.td}>
                      <p className="text-gray-200">{order.user_name ?? "—"}</p>
                      <p className="text-xs text-gray-400">{order.user_email}</p>
                    </td>
                    <td className={table.td}>
                      <Badge tone={ORDER_TONE[order.status]}>{ORDER_STATUS[order.status]?.label ?? order.status}</Badge>
                    </td>
                    <td className={table.tdNum}>{formatMoney(order.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        {/* Catalog & partners */}
        <Panel title="Catálogo y vendedores">
          {stats ? (
            <ul className="space-y-1">
              {[
                { to: "/admin/products", icon: Package, label: "Productos activos", value: stats.total_products },
                { to: "/admin/stores", icon: Store, label: "Tiendas activas", value: stats.total_stores },
                { to: "/admin/sellers", icon: UserCheck, label: "Vendedores", value: stats.total_sellers },
              ].map(({ to, icon: Icon, label, value }) => (
                <li key={to}>
                  <Link to={to} className="flex items-center gap-3 rounded-xl px-2 py-2.5 transition hover:bg-surface-700">
                    <Icon className="h-5 w-5 text-gray-400" aria-hidden="true" />
                    <span className="flex-1 text-sm text-gray-300">{label}</span>
                    <span className="font-semibold tabular-nums text-white">{value}</span>
                  </Link>
                </li>
              ))}
              {stats.pending_sellers > 0 && (
                <li className="pt-2">
                  <Link
                    to="/admin/sellers"
                    className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-3 text-sm"
                  >
                    <Badge tone="warning">Pendiente</Badge>
                    <span className="flex-1 text-gray-200">
                      {stats.pending_sellers} {stats.pending_sellers === 1 ? "vendedor espera" : "vendedores esperan"} aprobación
                    </span>
                    <ArrowRight className="h-4 w-4 text-gray-400" aria-hidden="true" />
                  </Link>
                </li>
              )}
            </ul>
          ) : (
            <div className="h-40 animate-pulse rounded-xl bg-surface-700" />
          )}
        </Panel>
      </div>
    </>
  );
}
