import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { adminApi } from "@/api/admin";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import {
  Badge,
  PageHeader,
  Pagination,
  SearchInput,
  TableEmpty,
  TableSkeleton,
  Toolbar,
} from "@/components/admin/ui";
import { field, table } from "@/components/admin/styles";
import { ORDER_STATUS, ORDER_STATUS_ORDER, ORDER_TONE, formatMoney, formatOrderDate } from "@/utils/orders";
import { useDebounced } from "@/utils/useDebounced";
import { cn } from "@/utils/cn";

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

// Changes with irreversible side effects (stock, customer notice) need confirmation
const CONFIRM_STATUSES = ["cancelled", "delivered", "refunded"];

export default function AdminOrdersPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState<{ order: AdminOrder; status: string } | null>(null);
  const debounced = useDebounced(search);

  const params = { page, per_page: 20, search: debounced || undefined, status: status || undefined };
  const { data, isLoading, isFetching, isError } = useQuery({
    queryKey: ["admin", "orders", params],
    queryFn: () => adminApi.listOrders(params).then((r) => r.data),
    placeholderData: (prev) => prev,
  });

  const statusMutation = useMutation({
    mutationFn: ({ order, status }: { order: AdminOrder; status: string }) => adminApi.updateOrderStatus(order.id, status),
    onSuccess: (_r, { order, status }) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "orders"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] });
      toast.success(`Pedido #${order.order_number}: ${ORDER_STATUS[status]?.label ?? status}`);
      setPending(null);
    },
    onError: () => {
      toast.error("No se pudo cambiar el estado");
      setPending(null);
    },
  });

  const changeStatus = (order: AdminOrder, next: string) => {
    if (next === order.status) return;
    if (CONFIRM_STATUSES.includes(next)) setPending({ order, status: next });
    else statusMutation.mutate({ order, status: next });
  };

  const items: AdminOrder[] = data?.items ?? [];

  return (
    <>
      <PageHeader title="Pedidos" description="Todos los pedidos del marketplace. Cambiá el estado desde la tabla." />

      <Toolbar>
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Número, cliente o email"
          label="Buscar pedidos"
        />
        <div className="w-44">
          <label htmlFor="order-status-filter" className="sr-only">Filtrar por estado</label>
          <select
            id="order-status-filter"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className={field}
          >
            <option value="">Todos los estados</option>
            {ORDER_STATUS_ORDER.map((s) => (
              <option key={s} value={s}>{ORDER_STATUS[s]?.label}</option>
            ))}
          </select>
        </div>
      </Toolbar>

      <div className={table.wrapper}>
        <table className={table.table}>
          <thead className={table.thead}>
            <tr>
              <th scope="col" className={table.th}>Pedido</th>
              <th scope="col" className={table.th}>Cliente</th>
              <th scope="col" className={table.th}>Estado</th>
              <th scope="col" className={table.thRight}>Total</th>
              <th scope="col" className={table.th}>Cambiar estado</th>
            </tr>
          </thead>
          <tbody className={cn(table.tbody, isFetching && !isLoading && "opacity-60")}>
            {isLoading && <TableSkeleton cols={5} />}
            {isError && <TableEmpty cols={5}>No se pudieron cargar los pedidos.</TableEmpty>}
            {data && items.length === 0 && (
              <TableEmpty cols={5}>{debounced || status ? "Ningún pedido coincide con el filtro." : "Todavía no hay pedidos."}</TableEmpty>
            )}
            {items.map((order) => (
              <tr key={order.id} className={table.tr}>
                <td className={table.td}>
                  <p className="whitespace-nowrap font-semibold text-white">#{order.order_number}</p>
                  <p className="text-xs tabular-nums text-gray-400">{formatOrderDate(order.created_at)}</p>
                </td>
                <td className={table.td}>
                  <p className="text-gray-200">{order.user_name ?? "—"}</p>
                  <p className="text-xs text-gray-400">{order.user_email}</p>
                </td>
                <td className={table.td}>
                  <Badge tone={ORDER_TONE[order.status]}>{ORDER_STATUS[order.status]?.label ?? order.status}</Badge>
                </td>
                <td className={table.tdNum}>{formatMoney(order.total)}</td>
                <td className={table.td}>
                  <label htmlFor={`status-${order.id}`} className="sr-only">Estado del pedido #{order.order_number}</label>
                  <select
                    id={`status-${order.id}`}
                    value={order.status}
                    disabled={statusMutation.isPending}
                    onChange={(e) => changeStatus(order, e.target.value)}
                    className={cn(field, "h-9 w-40")}
                  >
                    {ORDER_STATUS_ORDER.map((s) => (
                      <option key={s} value={s}>{ORDER_STATUS[s]?.label}</option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination pagination={data?.pagination} onPage={setPage} />

      {pending && (
        <ConfirmDialog
          title={`Marcar el pedido #${pending.order.order_number} como ${ORDER_STATUS[pending.status]?.label.toLowerCase()}`}
          confirmLabel="Confirmar cambio"
          danger={pending.status !== "delivered"}
          isLoading={statusMutation.isPending}
          onClose={() => setPending(null)}
          onConfirm={() => statusMutation.mutate(pending)}
        >
          {pending.status === "delivered"
            ? "Se descuenta el stock de forma definitiva y se le avisa al cliente por email."
            : "El cliente recibe un aviso por email. Revisá que el cambio sea correcto antes de confirmarlo."}
        </ConfirmDialog>
      )}
    </>
  );
}
