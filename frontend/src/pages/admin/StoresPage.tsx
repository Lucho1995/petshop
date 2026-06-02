import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff } from "lucide-react";
import toast from "react-hot-toast";
import { adminApi } from "@/api/admin";

interface AdminStore {
  id: string;
  name: string;
  slug: string;
  is_active: boolean;
  seller_name: string | null;
  created_at: string;
}

export default function AdminStoresPage() {
  const [page, setPage] = useState(1);
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "stores", page],
    queryFn: () => adminApi.listStores({ page, per_page: 20 }).then((r) => r.data),
  });

  const toggleMutation = useMutation({
    mutationFn: (id: string) => adminApi.toggleStore(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "stores"] });
      toast.success("Tienda actualizada");
    },
  });

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Tiendas</h1>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">Tienda</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">Slug</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">Vendedor</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">Estado</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">Fecha</th>
              <th className="px-6 py-3"></th>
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
            ) : data?.items?.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-12 text-center text-gray-500">No hay tiendas</td>
              </tr>
            ) : (
              data?.items?.map((store: AdminStore) => (
                <tr key={store.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 text-sm font-medium text-gray-900">{store.name}</td>
                  <td className="px-6 py-4 text-sm text-gray-500 font-mono">{store.slug}</td>
                  <td className="px-6 py-4 text-sm text-gray-600">{store.seller_name || "—"}</td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                      store.is_active ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                    }`}>
                      {store.is_active ? "Activa" : "Inactiva"}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-500">
                    {new Date(store.created_at).toLocaleDateString("es-AR")}
                  </td>
                  <td className="px-6 py-4">
                    <button
                      onClick={() => toggleMutation.mutate(store.id)}
                      className={`p-1.5 rounded-lg transition ${
                        store.is_active ? "text-red-500 hover:bg-red-50" : "text-green-500 hover:bg-green-50"
                      }`}
                      title={store.is_active ? "Desactivar" : "Activar"}
                    >
                      {store.is_active ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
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
