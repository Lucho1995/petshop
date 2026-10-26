import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Eye, EyeOff, Pencil, Star } from "lucide-react";
import { adminApi } from "@/api/admin";
import {
  ActiveBadge,
  Badge,
  PageHeader,
  Pagination,
  SearchInput,
  TableEmpty,
  TableSkeleton,
  Toolbar,
} from "@/components/admin/ui";
import { field, iconButton, table } from "@/components/admin/styles";
import { petTypeLabel } from "@/utils/appointments";
import { formatMoney } from "@/utils/orders";
import { useDebounced } from "@/utils/useDebounced";
import { cn } from "@/utils/cn";

interface AdminProduct {
  id: string;
  name: string;
  slug: string;
  base_price: string;
  pet_type: string | null;
  brand: string | null;
  is_active: boolean;
  is_featured: boolean;
  store_name: string | null;
  created_at: string;
}

export default function AdminProductsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const debounced = useDebounced(search);

  const params = { page, per_page: 20, search: debounced || undefined, status: status || undefined };
  const { data, isLoading, isFetching, isError } = useQuery({
    queryKey: ["admin", "products", params],
    queryFn: () => adminApi.listProducts(params).then((r) => r.data),
    placeholderData: (prev) => prev,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["admin", "products"] });

  const toggleMutation = useMutation({
    mutationFn: (p: AdminProduct) => adminApi.toggleProduct(p.id),
    onSuccess: (_r, p) => {
      invalidate();
      toast.success(p.is_active ? "Producto oculto de la tienda" : "Producto visible en la tienda");
    },
    onError: () => toast.error("No se pudo actualizar el producto"),
  });

  const featureMutation = useMutation({
    mutationFn: (p: AdminProduct) => adminApi.featureProduct(p.id),
    onSuccess: (_r, p) => {
      invalidate();
      toast.success(p.is_featured ? "Quitado de destacados" : "Agregado a destacados");
    },
    onError: () => toast.error("No se pudo actualizar el producto"),
  });

  const items: AdminProduct[] = data?.items ?? [];

  return (
    <>
      <PageHeader title="Productos" description="Catálogo de todas las tiendas del marketplace." />

      <Toolbar>
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Nombre o marca"
          label="Buscar productos"
        />
        <div className="w-44">
          <label htmlFor="product-status" className="sr-only">Filtrar</label>
          <select
            id="product-status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className={field}
          >
            <option value="">Todos</option>
            <option value="active">Activos</option>
            <option value="inactive">Inactivos</option>
            <option value="featured">Destacados</option>
          </select>
        </div>
      </Toolbar>

      <div className={table.wrapper}>
        <table className={table.table}>
          <thead className={table.thead}>
            <tr>
              <th scope="col" className={table.th}>Producto</th>
              <th scope="col" className={table.th}>Tienda</th>
              <th scope="col" className={table.th}>Mascota</th>
              <th scope="col" className={table.th}>Estado</th>
              <th scope="col" className={table.thRight}>Precio</th>
              <th scope="col" className={table.th}><span className="sr-only">Acciones</span></th>
            </tr>
          </thead>
          <tbody className={cn(table.tbody, isFetching && !isLoading && "opacity-60")}>
            {isLoading && <TableSkeleton cols={6} />}
            {isError && <TableEmpty cols={6}>No se pudieron cargar los productos.</TableEmpty>}
            {data && items.length === 0 && (
              <TableEmpty cols={6}>{debounced || status ? "Ningún producto coincide con el filtro." : "Todavía no hay productos."}</TableEmpty>
            )}
            {items.map((p) => (
              <tr key={p.id} className={table.tr}>
                <td className={table.td}>
                  <Link to={`/admin/products/${p.id}`} className="font-medium text-white hover:text-primary-600">
                    {p.name}
                  </Link>
                  <p className="text-xs text-gray-400">{p.brand || "Sin marca"}</p>
                </td>
                <td className={cn(table.td, "whitespace-nowrap")}>{p.store_name || "—"}</td>
                <td className={cn(table.td, "whitespace-nowrap")}>{p.pet_type ? petTypeLabel(p.pet_type) : "—"}</td>
                <td className={table.td}>
                  <div className="flex flex-wrap gap-1.5">
                    <ActiveBadge active={p.is_active} />
                    {p.is_featured && <Badge tone="warning">Destacado</Badge>}
                  </div>
                </td>
                <td className={table.tdNum}>{formatMoney(p.base_price)}</td>
                <td className={table.td}>
                  <div className="flex justify-end gap-1">
                    <button
                      onClick={() => featureMutation.mutate(p)}
                      aria-label={p.is_featured ? `Quitar ${p.name} de destacados` : `Destacar ${p.name}`}
                      aria-pressed={p.is_featured}
                      title={p.is_featured ? "Quitar destacado" : "Destacar"}
                      className={cn(iconButton, p.is_featured ? "text-amber-500" : "hover:text-amber-500")}
                    >
                      <Star className={cn("h-4 w-4", p.is_featured && "fill-current")} />
                    </button>
                    <button
                      onClick={() => toggleMutation.mutate(p)}
                      aria-label={p.is_active ? `Ocultar ${p.name}` : `Mostrar ${p.name}`}
                      title={p.is_active ? "Ocultar de la tienda" : "Mostrar en la tienda"}
                      className={cn(iconButton, "hover:text-primary-600")}
                    >
                      {p.is_active ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                    <Link to={`/admin/products/${p.id}`} aria-label={`Editar ${p.name}`} title="Editar" className={cn(iconButton, "hover:text-primary-600")}>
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
    </>
  );
}
