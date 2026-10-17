import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle, XCircle } from "lucide-react";
import toast from "react-hot-toast";
import { adminApi } from "@/api/admin";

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
  const [page, setPage] = useState(1);
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "sellers", page],
    queryFn: () => adminApi.listSellers({ page, per_page: 20 }).then((r) => r.data),
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) => adminApi.approveSeller(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "sellers"] });
      toast.success("Vendedor aprobado");
    },
  });

  const rejectMutation = useMutation({
    mutationFn: (id: string) => adminApi.rejectSeller(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "sellers"] });
      toast.success("Vendedor rechazado");
    },
  });

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold text-white mb-6">Vendedores</h1>

      <div className="bg-surface-800 rounded-xl border border-surface-600 overflow-x-auto">
        <table className="w-full">
          <thead className="bg-surface-700 border-b border-surface-600">
            <tr>
              <th className="text-left px-6 py-3 text-xs font-medium text-gray-400 uppercase">Empresa</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-gray-400 uppercase">CUIT</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-gray-400 uppercase">Responsable</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-gray-400 uppercase">Estado</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-gray-400 uppercase">Fecha</th>
              <th className="px-6 py-3 text-xs font-medium text-gray-400 uppercase">Acciones</th>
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
                <td colSpan={6} className="px-6 py-12 text-center text-gray-500">No hay vendedores</td>
              </tr>
            ) : (
              data?.items?.map((seller: AdminSeller) => (
                <tr key={seller.id} className="hover:bg-surface-700">
                  <td className="px-6 py-4 text-sm font-medium text-white">{seller.business_name}</td>
                  <td className="px-6 py-4 text-sm text-gray-500 font-mono">{seller.tax_id}</td>
                  <td className="px-6 py-4">
                    <p className="text-sm text-gray-200">{seller.user_name}</p>
                    <p className="text-xs text-gray-500">{seller.user_email}</p>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                      seller.is_approved ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700"
                    }`}>
                      {seller.is_approved ? "Aprobado" : "Pendiente"}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-500">
                    {new Date(seller.created_at).toLocaleDateString("es-AR")}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center justify-center gap-2">
                      {!seller.is_approved && (
                        <button
                          onClick={() => approveMutation.mutate(seller.id)}
                          className="p-1.5 rounded-lg text-green-400 hover:bg-green-900/30 transition"
                          title="Aprobar"
                        >
                          <CheckCircle className="w-5 h-5" />
                        </button>
                      )}
                      {seller.is_approved && (
                        <button
                          onClick={() => rejectMutation.mutate(seller.id)}
                          className="p-1.5 rounded-lg text-red-400 hover:bg-red-900/30 transition"
                          title="Revocar"
                        >
                          <XCircle className="w-5 h-5" />
                        </button>
                      )}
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
          <button disabled={!data.pagination.has_prev} onClick={() => setPage(page - 1)} className="px-4 py-2 border border-surface-500 text-gray-300 rounded-lg text-sm disabled:opacity-50">Anterior</button>
          <span className="px-4 py-2 text-sm text-gray-400">{data.pagination.page} / {data.pagination.pages}</span>
          <button disabled={!data.pagination.has_next} onClick={() => setPage(page + 1)} className="px-4 py-2 border border-surface-500 text-gray-300 rounded-lg text-sm disabled:opacity-50">Siguiente</button>
        </div>
      )}
    </div>
  );
}
