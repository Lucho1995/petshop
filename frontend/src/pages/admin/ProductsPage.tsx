import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Search, Eye, EyeOff, Star, StarOff } from "lucide-react";
import toast from "react-hot-toast";
import { adminApi } from "@/api/admin";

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
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "products", page],
    queryFn: () => adminApi.listProducts({ page, per_page: 20 }).then((r) => r.data),
  });

  const toggleMutation = useMutation({
    mutationFn: (id: string) => adminApi.toggleProduct(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
      toast.success("Producto actualizado");
    },
  });

  const featureMutation = useMutation({
    mutationFn: (id: string) => adminApi.featureProduct(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
      toast.success("Producto actualizado");
    },
  });

  const filteredItems = data?.items?.filter((p: AdminProduct) =>
    !search || p.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Productos</h1>
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Buscar..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">Producto</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">Precio</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">Tienda</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">Tipo</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">Estado</th>
              <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="animate-pulse">
                  {Array.from({ length: 6 }).map((_, j) => (
                    <td key={j} className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-24" /></td>
                  ))}
                </tr>
              ))
            ) : (
              filteredItems?.map((product: AdminProduct) => (
                <tr key={product.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4">
                    <div>
                      <p className="text-sm font-medium text-gray-900">{product.name}</p>
                      {product.brand && <p className="text-xs text-gray-500">{product.brand}</p>}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-900 font-medium">
                    ${Number(product.base_price).toLocaleString("es-AR")}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-600">{product.store_name || "—"}</td>
                  <td className="px-6 py-4 text-sm text-gray-600 capitalize">{product.pet_type || "—"}</td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                      product.is_active ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                    }`}>
                      {product.is_active ? "Activo" : "Inactivo"}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center justify-center gap-2">
                      <button
                        onClick={() => toggleMutation.mutate(product.id)}
                        className={`p-1.5 rounded-lg transition ${
                          product.is_active
                            ? "text-red-500 hover:bg-red-50"
                            : "text-green-500 hover:bg-green-50"
                        }`}
                        title={product.is_active ? "Desactivar" : "Activar"}
                      >
                        {product.is_active ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                      <button
                        onClick={() => featureMutation.mutate(product.id)}
                        className={`p-1.5 rounded-lg transition ${
                          product.is_featured
                            ? "text-yellow-500 hover:bg-yellow-50"
                            : "text-gray-400 hover:bg-gray-100"
                        }`}
                        title={product.is_featured ? "Quitar destacado" : "Destacar"}
                      >
                        {product.is_featured ? <Star className="w-4 h-4 fill-current" /> : <StarOff className="w-4 h-4" />}
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {data?.pagination && data.pagination.pages > 1 && (
        <div className="flex justify-center gap-2 mt-6">
          <button disabled={!data.pagination.has_prev} onClick={() => setPage(page - 1)} className="px-4 py-2 border border-gray-300 rounded-lg text-sm disabled:opacity-50">Anterior</button>
          <span className="px-4 py-2 text-sm text-gray-600">{data.pagination.page} / {data.pagination.pages}</span>
          <button disabled={!data.pagination.has_next} onClick={() => setPage(page + 1)} className="px-4 py-2 border border-gray-300 rounded-lg text-sm disabled:opacity-50">Siguiente</button>
        </div>
      )}
    </div>
  );
}
