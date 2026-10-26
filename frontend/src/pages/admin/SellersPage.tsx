import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Check, X } from "lucide-react";
import { adminApi } from "@/api/admin";
import Button from "@/components/ui/Button";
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
import { formatOrderDate } from "@/utils/orders";
import { useDebounced } from "@/utils/useDebounced";
import { cn } from "@/utils/cn";

interface AdminSeller {
  id: string;
  business_name: string;
  tax_id: string;
  is_approved: boolean;
  user_email: string | null;
  user_name: string | null;
  created_at: string;
}

export default function AdminSellersPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [revoking, setRevoking] = useState<AdminSeller | null>(null);
  const debounced = useDebounced(search);

  const params = { page, per_page: 20, search: debounced || undefined, status: status || undefined };
  const { data, isLoading, isFetching, isError } = useQuery({
    queryKey: ["admin", "sellers", params],
    queryFn: () => adminApi.listSellers(params).then((r) => r.data),
    placeholderData: (prev) => prev,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["admin", "sellers"] });
    queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] });
  };

  const approveMutation = useMutation({
    mutationFn: (s: AdminSeller) => adminApi.approveSeller(s.id),
    onSuccess: (_r, s) => {
      invalidate();
      toast.success(`${s.business_name} aprobado`);
    },
    onError: () => toast.error("No se pudo aprobar al vendedor"),
  });

  const rejectMutation = useMutation({
    mutationFn: (s: AdminSeller) => adminApi.rejectSeller(s.id),
    onSuccess: (_r, s) => {
      invalidate();
      toast.success(`Se revocó la aprobación de ${s.business_name}`);
      setRevoking(null);
    },
    onError: () => toast.error("No se pudo revocar la aprobación"),
  });

  const items: AdminSeller[] = data?.items ?? [];

  return (
    <>
      <PageHeader title="Vendedores" description="Solicitudes y vendedores aprobados para publicar en el marketplace." />

      <Toolbar>
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Negocio, CUIT, nombre o email"
          label="Buscar vendedores"
        />
        <div className="w-44">
          <label htmlFor="seller-status" className="sr-only">Filtrar</label>
          <select
            id="seller-status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className={field}
          >
            <option value="">Todos</option>
            <option value="pending">Pendientes</option>
            <option value="approved">Aprobados</option>
          </select>
        </div>
      </Toolbar>

      <div className={table.wrapper}>
        <table className={table.table}>
          <thead className={table.thead}>
            <tr>
              <th scope="col" className={table.th}>Negocio</th>
              <th scope="col" className={table.th}>Titular</th>
              <th scope="col" className={table.th}>Estado</th>
              <th scope="col" className={table.th}>Solicitud</th>
              <th scope="col" className={table.th}><span className="sr-only">Acciones</span></th>
            </tr>
          </thead>
          <tbody className={cn(table.tbody, isFetching && !isLoading && "opacity-60")}>
            {isLoading && <TableSkeleton cols={5} />}
            {isError && <TableEmpty cols={5}>No se pudieron cargar los vendedores.</TableEmpty>}
            {data && items.length === 0 && (
              <TableEmpty cols={5}>{debounced || status ? "Ningún vendedor coincide con el filtro." : "Todavía no hay vendedores."}</TableEmpty>
            )}
            {items.map((s) => (
              <tr key={s.id} className={table.tr}>
                <td className={table.td}>
                  <p className="font-medium text-white">{s.business_name}</p>
                  <p className="font-mono text-xs text-gray-400">CUIT {s.tax_id}</p>
                </td>
                <td className={table.td}>
                  <p className="text-gray-200">{s.user_name ?? "—"}</p>
                  <p className="text-xs text-gray-400">{s.user_email}</p>
                </td>
                <td className={table.td}>
                  <Badge tone={s.is_approved ? "success" : "warning"}>{s.is_approved ? "Aprobado" : "Pendiente"}</Badge>
                </td>
                <td className={cn(table.td, "whitespace-nowrap tabular-nums")}>{formatOrderDate(s.created_at)}</td>
                <td className={table.td}>
                  <div className="flex justify-end">
                    {s.is_approved ? (
                      <Button size="sm" variant="ghost" onClick={() => setRevoking(s)} className="hover:text-red-500">
                        <X className="mr-1 h-4 w-4" aria-hidden="true" /> Revocar
                      </Button>
                    ) : (
                      <Button size="sm" onClick={() => approveMutation.mutate(s)} isLoading={approveMutation.isPending && approveMutation.variables?.id === s.id}>
                        <Check className="mr-1 h-4 w-4" aria-hidden="true" /> Aprobar
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination pagination={data?.pagination} onPage={setPage} />

      {revoking && (
        <ConfirmDialog
          title={`Revocar a ${revoking.business_name}`}
          confirmLabel="Revocar aprobación"
          danger
          isLoading={rejectMutation.isPending}
          onClose={() => setRevoking(null)}
          onConfirm={() => rejectMutation.mutate(revoking)}
        >
          El vendedor deja de poder publicar y administrar sus tiendas hasta que lo vuelvas a aprobar.
        </ConfirmDialog>
      )}
    </>
  );
}
