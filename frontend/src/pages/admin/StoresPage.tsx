import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Eye, EyeOff, Pencil } from "lucide-react";
import { adminApi } from "@/api/admin";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import {
  ActiveBadge,
  PageHeader,
  Pagination,
  SearchInput,
  TableEmpty,
  TableSkeleton,
  Toolbar,
} from "@/components/admin/ui";
import { field, iconButton, table } from "@/components/admin/styles";
import { formatOrderDate } from "@/utils/orders";
import { useDebounced } from "@/utils/useDebounced";
import { cn } from "@/utils/cn";

interface AdminStore {
  id: string;
  name: string;
  slug: string;
  is_active: boolean;
  seller_name: string | null;
  created_at: string;
}

export default function AdminStoresPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [hiding, setHiding] = useState<AdminStore | null>(null);
  const debounced = useDebounced(search);

  const params = { page, per_page: 20, search: debounced || undefined, status: status || undefined };
  const { data, isLoading, isFetching, isError } = useQuery({
    queryKey: ["admin", "stores", params],
    queryFn: () => adminApi.listStores(params).then((r) => r.data),
    placeholderData: (prev) => prev,
  });

  const toggleMutation = useMutation({
    mutationFn: (s: AdminStore) => adminApi.toggleStore(s.id),
    onSuccess: (_r, s) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "stores"] });
      toast.success(s.is_active ? "Tienda desactivada" : "Tienda activada");
      setHiding(null);
    },
    onError: () => toast.error("No se pudo actualizar la tienda"),
  });

  const items: AdminStore[] = data?.items ?? [];

  return (
    <>
      <PageHeader title="Tiendas" description="Tiendas de los vendedores del marketplace." />

      <Toolbar>
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Nombre de la tienda"
          label="Buscar tiendas"
        />
        <div className="w-40">
          <label htmlFor="store-status" className="sr-only">Filtrar</label>
          <select
            id="store-status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className={field}
          >
            <option value="">Todas</option>
            <option value="active">Activas</option>
            <option value="inactive">Inactivas</option>
          </select>
        </div>
      </Toolbar>

      <div className={table.wrapper}>
        <table className={table.table}>
          <thead className={table.thead}>
            <tr>
              <th scope="col" className={table.th}>Tienda</th>
              <th scope="col" className={table.th}>Vendedor</th>
              <th scope="col" className={table.th}>Estado</th>
              <th scope="col" className={table.th}>Alta</th>
              <th scope="col" className={table.th}><span className="sr-only">Acciones</span></th>
            </tr>
          </thead>
          <tbody className={cn(table.tbody, isFetching && !isLoading && "opacity-60")}>
            {isLoading && <TableSkeleton cols={5} />}
            {isError && <TableEmpty cols={5}>No se pudieron cargar las tiendas.</TableEmpty>}
            {data && items.length === 0 && (
              <TableEmpty cols={5}>{debounced || status ? "Ninguna tienda coincide con el filtro." : "Todavía no hay tiendas."}</TableEmpty>
            )}
            {items.map((s) => (
              <tr key={s.id} className={table.tr}>
                <td className={table.td}>
                  <Link to={`/admin/stores/${s.id}`} className="font-medium text-white hover:text-primary-600">{s.name}</Link>
                  <p className="font-mono text-xs text-gray-400">/{s.slug}</p>
                </td>
                <td className={table.td}>{s.seller_name || "—"}</td>
                <td className={table.td}><ActiveBadge active={s.is_active} /></td>
                <td className={cn(table.td, "whitespace-nowrap tabular-nums")}>{formatOrderDate(s.created_at)}</td>
                <td className={table.td}>
                  <div className="flex justify-end gap-1">
                    <button
                      onClick={() => (s.is_active ? setHiding(s) : toggleMutation.mutate(s))}
                      aria-label={s.is_active ? `Desactivar ${s.name}` : `Activar ${s.name}`}
                      title={s.is_active ? "Desactivar" : "Activar"}
                      className={cn(iconButton, "hover:text-primary-600")}
                    >
                      {s.is_active ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                    <Link to={`/admin/stores/${s.id}`} aria-label={`Editar ${s.name}`} title="Editar" className={cn(iconButton, "hover:text-primary-600")}>
                      <Pencil className="h-4 w-4" />
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination pagination={data?.pagination} onPage={setPage} />

      {hiding && (
        <ConfirmDialog
          title={`Desactivar ${hiding.name}`}
          confirmLabel="Desactivar"
          isLoading={toggleMutation.isPending}
          onClose={() => setHiding(null)}
          onConfirm={() => toggleMutation.mutate(hiding)}
        >
          La tienda y sus productos dejan de mostrarse en el sitio. Podés volver a activarla cuando quieras.
        </ConfirmDialog>
      )}
    </>
  );
}
