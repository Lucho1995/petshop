import { useQuery } from "@tanstack/react-query";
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

function StatCard({ icon: Icon, label, value, color }: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  color: string;
}) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-500">{label}</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">{value}</p>
        </div>
        <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${color}`}>
          <Icon className="w-6 h-6 text-white" />
        </div>
      </div>
    </div>
  );
}

const statusLabels: Record<string, string> = {
  pending: "Pendiente",
  confirmed: "Confirmado",
  processing: "Procesando",
  shipped: "Enviado",
  delivered: "Entregado",
  cancelled: "Cancelado",
  refunded: "Reembolsado",
};

export default function DashboardPage() {
  const { data: stats, isLoading } = useQuery<DashboardStats>({
    queryKey: ["admin", "dashboard"],
    queryFn: () => adminApi.dashboard().then((r) => r.data),
  });

  if (isLoading) {
    return (
      <div className="p-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="bg-white rounded-xl border border-gray-200 p-6 animate-pulse">
              <div className="h-4 bg-gray-200 rounded w-1/3 mb-3" />
              <div className="h-8 bg-gray-200 rounded w-1/2" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!stats) return null;

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Dashboard</h1>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        <StatCard icon={DollarSign} label="Ingresos" value={`$${stats.revenue.toLocaleString("es-AR")}`} color="bg-green-500" />
        <StatCard icon={ShoppingCart} label="Pedidos" value={stats.total_orders} color="bg-blue-500" />
        <StatCard icon={Users} label="Usuarios" value={stats.total_users} color="bg-purple-500" />
        <StatCard icon={Package} label="Productos" value={stats.total_products} color="bg-orange-500" />
        <StatCard icon={Store} label="Tiendas" value={stats.total_stores} color="bg-cyan-500" />
        <StatCard icon={UserCheck} label="Vendedores pendientes" value={stats.pending_sellers} color="bg-red-500" />
      </div>

      {/* Orders by status */}
      <div className="mt-8 bg-white rounded-xl border border-gray-200 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Pedidos por estado</h2>
        {Object.keys(stats.orders_by_status).length === 0 ? (
          <p className="text-sm text-gray-500">No hay pedidos aún</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {Object.entries(stats.orders_by_status).map(([status, count]) => (
              <div key={status} className="text-center p-3 bg-gray-50 rounded-lg">
                <p className="text-2xl font-bold text-gray-900">{count}</p>
                <p className="text-sm text-gray-500 mt-1">{statusLabels[status] || status}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
