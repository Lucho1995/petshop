import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Package, ChevronRight } from "lucide-react";
import { ordersApi } from "@/api/orders";

const statusLabels: Record<string, { label: string; color: string }> = {
  pending: { label: "Pendiente", color: "bg-yellow-100 text-yellow-800" },
  confirmed: { label: "Confirmado", color: "bg-blue-100 text-blue-800" },
  processing: { label: "Procesando", color: "bg-blue-100 text-blue-800" },
  shipped: { label: "Enviado", color: "bg-purple-100 text-purple-800" },
  delivered: { label: "Entregado", color: "bg-green-100 text-green-800" },
  cancelled: { label: "Cancelado", color: "bg-red-100 text-red-800" },
  refunded: { label: "Reembolsado", color: "bg-gray-100 text-gray-800" },
};

export default function OrdersPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["orders"],
    queryFn: () => ordersApi.list(),
    select: (res) => res.data,
  });

  if (isLoading) {
    return <div className="max-w-4xl mx-auto px-4 py-8 animate-pulse">Cargando pedidos...</div>;
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="text-2xl font-bold text-white mb-6">Mis pedidos</h1>

      {!data || data.items.length === 0 ? (
        <div className="text-center py-16">
          <Package className="w-16 h-16 text-gray-600 mx-auto" />
          <h2 className="text-xl font-semibold text-white mt-4">No tenés pedidos</h2>
          <p className="text-gray-400 mt-2">Cuando realices una compra, tus pedidos aparecerán acá.</p>
          <Link
            to="/products"
            className="inline-block mt-4 px-6 py-2 bg-primary-600 text-black font-semibold rounded-lg hover:bg-primary-700 transition"
          >
            Ver productos
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {data.items.map((order) => {
            const status = statusLabels[order.status] || { label: order.status, color: "bg-gray-100 text-gray-800" };
            return (
              <Link
                key={order.id}
                to={`/orders/${order.id}`}
                className="block bg-surface-800 rounded-lg border border-surface-600 p-4 hover:border-primary-600/30 transition"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-white">Pedido #{order.order_number}</p>
                    <p className="text-sm text-gray-500 mt-1">
                      {new Date(order.created_at).toLocaleDateString("es-AR")}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${status.color}`}>
                      {status.label}
                    </span>
                    <p className="font-semibold text-gray-200">
                      ${Number(order.total).toLocaleString("es-AR")}
                    </p>
                    <ChevronRight className="w-4 h-4 text-gray-500" />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
