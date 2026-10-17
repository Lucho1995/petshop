import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Users, Package, ShoppingCart, Store, DollarSign, UserCheck } from "lucide-react";
import { adminApi } from "@/api/admin";

interface DashboardStats {
  total_users: number;
  total_products: number;
  total_orders: number;
  total_stores: number;
  total_sellers: number;
  pending_sellers: number;
  revenue: number;
  orders_by_status: Record<string, number>;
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

function StatCard({ icon: Icon, label, value, color }: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  color: string;
}) {
  return (
    <div className="bg-surface-800 rounded-xl border border-surface-600 p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-400">{label}</p>
          <p className="text-2xl font-bold text-white mt-1">{value}</p>
        </div>
        <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${color}`}>
          <Icon className="w-6 h-6 text-white" />
        </div>
      </div>
    </div>
  );
}

const statusMeta: Record<string, { label: string; badge: string; dot: string }> = {
  pending: { label: "Pendiente", badge: "bg-yellow-100 text-yellow-800", dot: "bg-yellow-500" },
  confirmed: { label: "Confirmado", badge: "bg-blue-100 text-blue-800", dot: "bg-blue-500" },
  processing: { label: "Procesando", badge: "bg-blue-100 text-blue-800", dot: "bg-sky-500" },
  shipped: { label: "Enviado", badge: "bg-purple-100 text-purple-800", dot: "bg-purple-500" },
  delivered: { label: "Entregado", badge: "bg-green-100 text-green-800", dot: "bg-green-500" },
  cancelled: { label: "Cancelado", badge: "bg-red-100 text-red-800", dot: "bg-red-500" },
  refunded: { label: "Reembolsado", badge: "bg-gray-100 text-gray-800", dot: "bg-gray-500" },
};

const getStatus = (status: string) =>
  statusMeta[status] || { label: status, badge: "bg-gray-100 text-gray-800", dot: "bg-gray-500" };

export default function DashboardPage() {
  const { data: stats, isLoading } = useQuery<DashboardStats>({
    queryKey: ["admin", "dashboard"],
    queryFn: () => adminApi.dashboard().then((r) => r.data),
  });

  const { data: recentOrders, isLoading: ordersLoading } = useQuery({
    queryKey: ["admin", "dashboard", "recent-orders"],
    queryFn: () => adminApi.listOrders({ page: 1, per_page: 5 }).then((r) => r.data),
  });

  if (isLoading) {
    return (
      <div className="p-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="bg-surface-800 rounded-xl border border-surface-600 p-6 animate-pulse">
              <div className="h-4 bg-surface-600 rounded w-1/3 mb-3" />
              <div className="h-8 bg-surface-600 rounded w-1/2" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!stats) return null;

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold text-white mb-6">Dashboard</h1>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        <StatCard icon={DollarSign} label="Ingresos" value={`$${stats.revenue.toLocaleString("es-AR")}`} color="bg-green-500" />
        <StatCard icon={ShoppingCart} label="Pedidos" value={stats.total_orders} color="bg-blue-500" />
        <StatCard icon={Users} label="Usuarios" value={stats.total_users} color="bg-purple-500" />
        <StatCard icon={Package} label="Productos" value={stats.total_products} color="bg-orange-500" />
        <StatCard icon={Store} label="Tiendas" value={stats.total_stores} color="bg-cyan-500" />
        <StatCard icon={UserCheck} label="Vendedores pendientes" value={stats.pending_sellers} color="bg-red-500" />
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Orders by status */}
        <div className="bg-surface-800 rounded-xl border border-surface-600 p-6">
          <h2 className="text-lg font-semibold text-white mb-4">Pedidos por estado</h2>
          {Object.keys(stats.orders_by_status).length === 0 ? (
            <p className="text-sm text-gray-500">No hay pedidos aún</p>
          ) : (
            <ul className="space-y-3">
              {Object.entries(stats.orders_by_status).map(([status, count]) => (
                <li key={status} className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-sm text-gray-300">
                    <span className={`w-2.5 h-2.5 rounded-full ${getStatus(status).dot}`} />
                    {getStatus(status).label}
                  </span>
                  <span className="text-sm font-bold text-white bg-surface-700 rounded-full px-2.5 py-0.5">
                    {count}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Recent orders */}
        <div className="lg:col-span-2 bg-surface-800 rounded-xl border border-surface-600 overflow-hidden">
          <div className="flex items-center justify-between p-6 pb-4">
            <h2 className="text-lg font-semibold text-white">Últimos pedidos</h2>
            <Link to="/admin/orders" className="text-sm text-primary-600 hover:underline">
              Ver todos
            </Link>
          </div>
          <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-surface-700 border-y border-surface-600">
              <tr>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-400 uppercase">Pedido</th>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-400 uppercase">Cliente</th>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-400 uppercase">Total</th>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-400 uppercase">Estado</th>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-400 uppercase">Fecha</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-600">
              {ordersLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    {Array.from({ length: 5 }).map((_, j) => (
                      <td key={j} className="px-6 py-4"><div className="h-4 bg-surface-600 rounded w-20" /></td>
                    ))}
                  </tr>
                ))
              ) : !recentOrders?.items?.length ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-gray-500">No hay pedidos aún</td>
                </tr>
              ) : (
                recentOrders.items.map((order: AdminOrder) => (
                  <tr key={order.id} className="hover:bg-surface-700">
                    <td className="px-6 py-4 text-sm font-medium text-white">#{order.order_number}</td>
                    <td className="px-6 py-4">
                      <p className="text-sm text-gray-200">{order.user_name}</p>
                      <p className="text-xs text-gray-500">{order.user_email}</p>
                    </td>
                    <td className="px-6 py-4 text-sm font-medium text-primary-600">
                      ${Number(order.total).toLocaleString("es-AR")}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatus(order.status).badge}`}>
                        {getStatus(order.status).label}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {new Date(order.created_at).toLocaleDateString("es-AR")}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          </div>
        </div>
      </div>
    </div>
  );
}
