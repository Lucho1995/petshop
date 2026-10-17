import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { adminApi } from "@/api/admin";

interface AdminOrder {
  id: string;
  order_number: string;
  status: string;
  subtotal: string;
  total: string;
  user_email: string | null;
  user_name: string | null;
  created_at: string;
}

const statusOptions = [
  { value: "pending", label: "Pendiente", color: "bg-yellow-100 text-yellow-800" },
  { value: "confirmed", label: "Confirmado", color: "bg-blue-100 text-blue-800" },
  { value: "processing", label: "Procesando", color: "bg-blue-100 text-blue-800" },
  { value: "shipped", label: "Enviado", color: "bg-purple-100 text-purple-800" },
  { value: "delivered", label: "Entregado", color: "bg-green-100 text-green-800" },
  { value: "cancelled", label: "Cancelado", color: "bg-red-100 text-red-800" },
];

export default function AdminOrdersPage() {
  const [page, setPage] = useState(1);
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "orders", page],
    queryFn: () => adminApi.listOrders({ page, per_page: 20 }).then((r) => r.data),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      adminApi.updateOrderStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "orders"] });
      toast.success("Estado actualizado");
    },
  });

  const getStatusStyle = (status: string) =>
    statusOptions.find((s) => s.value === status)?.color || "bg-gray-100 text-gray-800";

  const getStatusLabel = (status: string) =>
    statusOptions.find((s) => s.value === status)?.label || status;

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold text-white mb-6">Pedidos</h1>

      <div className="bg-surface-800 rounded-xl border border-surface-600 overflow-x-auto">
        <table className="w-full">
          <thead className="bg-surface-700 border-b border-surface-600">
            <tr>
              <th className="text-left px-6 py-3 text-xs font-medium text-gray-400 uppercase">Pedido</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-gray-400 uppercase">Cliente</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-gray-400 uppercase">Total</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-gray-400 uppercase">Estado</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-gray-400 uppercase">Fecha</th>
              <th className="px-6 py-3 text-xs font-medium text-gray-400 uppercase">Cambiar estado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-600">
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="animate-pulse">
                  {Array.from({ length: 6 }).map((_, j) => (
                    <td key={j} className="px-6 py-4"><div className="h-4 bg-surface-600 rounded w-24" /></td>
                  ))}
                </tr>
              ))
            ) : data?.items?.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-12 text-center text-gray-500">No hay pedidos</td>
              </tr>
            ) : (
              data?.items?.map((order: AdminOrder) => (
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
                    <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusStyle(order.status)}`}>
                      {getStatusLabel(order.status)}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-500">
                    {new Date(order.created_at).toLocaleDateString("es-AR")}
                  </td>
                  <td className="px-6 py-4">
                    <select
                      value={order.status}
                      onChange={(e) =>
                        statusMutation.mutate({ id: order.id, status: e.target.value })
                      }
                      className="text-xs border border-surface-500 bg-surface-700 text-gray-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-primary-500"
                    >
                      {statusOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {data?.pagination && data.pagination.pages > 1 && (
        <div className="flex justify-center gap-2 mt-6">
          <button disabled={!data.pagination.has_prev} onClick={() => setPage(page - 1)} className="px-4 py-2 border border-surface-500 text-gray-300 rounded-lg text-sm disabled:opacity-50">Anterior</button>
          <span className="px-4 py-2 text-sm text-gray-400">{data.pagination.page} / {data.pagination.pages}</span>
          <button disabled={!data.pagination.has_next} onClick={() => setPage(page + 1)} className="px-4 py-2 border border-surface-500 text-gray-300 rounded-lg text-sm disabled:opacity-50">Siguiente</button>
        </div>
      )}
    </div>
  );
}
