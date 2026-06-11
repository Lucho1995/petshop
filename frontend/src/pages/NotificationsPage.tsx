import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Bell, BellOff, Check, CheckCheck, Package, CreditCard, Truck, Info } from "lucide-react";
import api from "@/api/client";
import type { Notification } from "@/types";
import Button from "@/components/ui/Button";

const typeIcons: Record<string, typeof Bell> = {
  order: Package,
  payment: CreditCard,
  shipping: Truck,
  info: Info,
};

export default function NotificationsPage() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<"all" | "unread">("all");

  const { data: notifications, isLoading } = useQuery({
    queryKey: ["notifications"],
    queryFn: () => api.get<Notification[]>("/notifications/").then((r) => r.data),
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => api.put(`/notifications/${id}/read`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => api.put("/notifications/read-all"),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  if (isLoading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-8 animate-pulse">
        <div className="h-8 bg-surface-600 rounded w-48 mb-6" />
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 bg-surface-700 rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  const filtered =
    filter === "unread"
      ? notifications?.filter((n) => !n.is_read) ?? []
      : notifications ?? [];

  const unreadCount = notifications?.filter((n) => !n.is_read).length ?? 0;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-white">Notificaciones</h1>
        {unreadCount > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => markAllReadMutation.mutate()}
            isLoading={markAllReadMutation.isPending}
          >
            <CheckCheck className="w-4 h-4 mr-1" />
            Marcar todas como leídas
          </Button>
        )}
      </div>

      <div className="flex gap-2 mb-6">
        <button
          onClick={() => setFilter("all")}
          className={`px-3 py-1.5 rounded-full text-sm font-medium transition ${
            filter === "all"
              ? "bg-primary-100 text-primary-600"
              : "bg-surface-700 text-gray-400 hover:bg-surface-600"
          }`}
        >
          Todas
        </button>
        <button
          onClick={() => setFilter("unread")}
          className={`px-3 py-1.5 rounded-full text-sm font-medium transition ${
            filter === "unread"
              ? "bg-primary-100 text-primary-600"
              : "bg-surface-700 text-gray-400 hover:bg-surface-600"
          }`}
        >
          Sin leer {unreadCount > 0 && `(${unreadCount})`}
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-16">
          <BellOff className="w-16 h-16 text-gray-600 mx-auto" />
          <h2 className="text-xl font-semibold text-white mt-4">
            {filter === "unread" ? "No tenés notificaciones sin leer" : "No tenés notificaciones"}
          </h2>
          <p className="text-gray-500 mt-2">
            Cuando haya novedades sobre tus pedidos o tu cuenta, aparecerán acá.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((notification) => {
            const Icon = typeIcons[notification.type] || Bell;
            return (
              <div
                key={notification.id}
                className={`flex items-start gap-4 p-4 rounded-lg border transition ${
                  notification.is_read
                    ? "bg-surface-800 border-surface-600"
                    : "bg-primary-50 border-primary-200"
                }`}
              >
                <div
                  className={`p-2 rounded-full shrink-0 ${
                    notification.is_read ? "bg-surface-700" : "bg-primary-100"
                  }`}
                >
                  <Icon
                    className={`w-5 h-5 ${
                      notification.is_read ? "text-gray-500" : "text-primary-600"
                    }`}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p
                    className={`font-medium ${
                      notification.is_read ? "text-gray-400" : "text-white"
                    }`}
                  >
                    {notification.title}
                  </p>
                  <p className="text-sm text-gray-500 mt-0.5">{notification.message}</p>
                  <p className="text-xs text-gray-400 mt-1">
                    {new Date(notification.created_at).toLocaleDateString("es-AR", {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
                {!notification.is_read && (
                  <button
                    onClick={() => markReadMutation.mutate(notification.id)}
                    className="p-1.5 text-gray-500 hover:text-primary-600 transition shrink-0"
                    title="Marcar como leída"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
