import { Link, useParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Package, XCircle } from "lucide-react";
import toast from "react-hot-toast";
import { ordersApi } from "@/api/orders";
import Button from "@/components/ui/Button";

const statusLabels: Record<string, { label: string; color: string }> = {
  pending: { label: "Pendiente", color: "bg-yellow-100 text-yellow-800" },
  confirmed: { label: "Confirmado", color: "bg-blue-100 text-blue-800" },
  processing: { label: "Procesando", color: "bg-blue-100 text-blue-800" },
  shipped: { label: "Enviado", color: "bg-purple-100 text-purple-800" },
  delivered: { label: "Entregado", color: "bg-green-100 text-green-800" },
  cancelled: { label: "Cancelado", color: "bg-red-100 text-red-800" },
  refunded: { label: "Reembolsado", color: "bg-gray-100 text-gray-800" },
};

const statusSteps = ["pending", "confirmed", "processing", "shipped", "delivered"];

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();

  const { data: order, isLoading, error } = useQuery({
    queryKey: ["orders", id],
    queryFn: () => ordersApi.get(id!).then((r) => r.data),
    enabled: !!id,
  });

  const cancelMutation = useMutation({
    mutationFn: () => ordersApi.cancel(id!),
    onSuccess: () => {
      toast.success("Pedido cancelado");
      queryClient.invalidateQueries({ queryKey: ["orders", id] });
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
    onError: () => toast.error("No se pudo cancelar el pedido"),
  });

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8 animate-pulse">
        <div className="h-6 bg-surface-600 rounded w-32 mb-6" />
        <div className="h-8 bg-surface-600 rounded w-64 mb-4" />
        <div className="space-y-4">
          <div className="h-40 bg-surface-700 rounded-xl" />
          <div className="h-60 bg-surface-700 rounded-xl" />
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <Package className="w-16 h-16 text-gray-600 mx-auto" />
        <h2 className="text-xl font-semibold text-white mt-4">Pedido no encontrado</h2>
        <Link to="/orders" className="text-primary-600 hover:text-primary-700 mt-4 inline-block">
          Volver a mis pedidos
        </Link>
      </div>
    );
  }

  const status = statusLabels[order.status] || { label: order.status, color: "bg-gray-100 text-gray-800" };
  const currentStepIndex = statusSteps.indexOf(order.status);
  const canCancel = ["pending", "confirmed"].includes(order.status);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Link
        to="/orders"
        className="inline-flex items-center gap-1 text-sm text-gray-400 hover:text-primary-600 mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        Volver a mis pedidos
      </Link>

      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Pedido #{order.order_number}
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Realizado el {new Date(order.created_at).toLocaleDateString("es-AR", {
              day: "numeric",
              month: "long",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
        </div>
        <span className={`px-3 py-1 rounded-full text-sm font-medium ${status.color}`}>
          {status.label}
        </span>
      </div>

      {/* Progress tracker */}
      {!["cancelled", "refunded"].includes(order.status) && (
        <div className="bg-surface-800 rounded-xl border border-surface-600 p-6 mb-6">
          <div className="flex items-center justify-between">
            {statusSteps.map((step, i) => {
              const stepInfo = statusLabels[step];
              const isCompleted = i <= currentStepIndex;
              const isCurrent = i === currentStepIndex;
              return (
                <div key={step} className="flex-1 flex flex-col items-center relative">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium z-10 ${
                      isCurrent
                        ? "bg-primary-600 text-on-primary ring-4 ring-primary-100"
                        : isCompleted
                        ? "bg-primary-600 text-on-primary"
                        : "bg-surface-600 text-gray-500"
                    }`}
                  >
                    {i + 1}
                  </div>
                  <span
                    className={`text-xs mt-2 ${
                      isCompleted ? "text-primary-600 font-medium" : "text-gray-500"
                    }`}
                  >
                    {stepInfo?.label}
                  </span>
                  {i < statusSteps.length - 1 && (
                    <div
                      className={`absolute top-4 left-1/2 w-full h-0.5 ${
                        i < currentStepIndex ? "bg-primary-600" : "bg-surface-600"
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Items */}
        <div className="lg:col-span-2">
          <div className="bg-surface-800 rounded-xl border border-surface-600 p-6">
            <h2 className="font-semibold text-white mb-4 flex items-center gap-2">
              <Package className="w-5 h-5 text-primary-600" />
              Productos ({order.items.length})
            </h2>
            <div className="space-y-4">
              {order.items.map((item) => (
                <div key={item.id} className="flex items-center gap-4 py-3 border-b border-surface-600 last:border-0">
                  <div className="w-16 h-16 bg-surface-700 rounded-lg shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-white truncate">{item.product_name}</p>
                    <p className="text-sm text-gray-500">{item.variant_name}</p>
                    <p className="text-xs text-gray-600">SKU: {item.sku}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-gray-500">x{item.quantity}</p>
                    <p className="font-medium text-gray-200">
                      ${Number(item.subtotal).toLocaleString("es-AR")}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {order.notes && (
            <div className="bg-surface-800 rounded-xl border border-surface-600 p-6 mt-4">
              <h3 className="font-semibold text-white mb-2">Notas</h3>
              <p className="text-sm text-gray-400">{order.notes}</p>
            </div>
          )}
        </div>

        {/* Summary sidebar */}
        <div className="space-y-4">
          <div className="bg-surface-800 rounded-xl border border-surface-600 p-6">
            <h3 className="font-semibold text-white mb-4">Resumen</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Subtotal</span>
                <span>${Number(order.subtotal).toLocaleString("es-AR")}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Envío</span>
                <span>${Number(order.shipping_cost).toLocaleString("es-AR")}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">IVA</span>
                <span>${Number(order.tax_amount).toLocaleString("es-AR")}</span>
              </div>
              {Number(order.discount_amount) > 0 && (
                <div className="flex justify-between text-green-600">
                  <span>Descuento</span>
                  <span>-${Number(order.discount_amount).toLocaleString("es-AR")}</span>
                </div>
              )}
            </div>
            <div className="border-t border-surface-600 mt-4 pt-4 flex justify-between font-bold text-lg">
              <span className="text-white">Total</span>
              <span className="text-primary-600">
                ${Number(order.total).toLocaleString("es-AR")}
              </span>
            </div>
          </div>

          {canCancel && (
            <Button
              variant="outline"
              className="w-full text-red-400 border-red-800 hover:bg-red-900/30"
              onClick={() => {
                if (window.confirm("¿Estás seguro que querés cancelar este pedido?")) {
                  cancelMutation.mutate();
                }
              }}
              isLoading={cancelMutation.isPending}
            >
              <XCircle className="w-4 h-4 mr-2" />
              Cancelar pedido
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
