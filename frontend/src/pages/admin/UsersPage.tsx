import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Search, Pencil, Ban, CheckCircle, UserX, UserCheck } from "lucide-react";
import toast from "react-hot-toast";
import { adminApi } from "@/api/admin";

interface AdminUser {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  phone: string | null;
  is_active: boolean;
  is_verified: boolean;
  role: string | null;
  created_at: string;
}

export default function UsersPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "users", page],
    queryFn: () => adminApi.listUsers({ page, per_page: 20 }).then((r) => r.data),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Record<string, unknown> }) =>
      adminApi.updateUser(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      toast.success("Usuario actualizado");
    },
  });

  const filteredItems = data?.items?.filter((u: AdminUser) =>
    !search || u.email.includes(search) || `${u.first_name} ${u.last_name}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-white">Usuarios</h1>
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Buscar..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 pr-4 py-2 border border-surface-500 bg-surface-800 text-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 placeholder:text-gray-500"
          />
        </div>
      </div>

      <div className="bg-surface-800 rounded-xl border border-surface-600 overflow-x-auto">
        <table className="w-full">
          <thead className="bg-surface-700 border-b border-surface-600">
            <tr>
              <th className="text-left px-6 py-3 text-xs font-medium text-gray-400 uppercase">Usuario</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-gray-400 uppercase">Email</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-gray-400 uppercase">Rol</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-gray-400 uppercase">Estado</th>
              <th className="text-left px-6 py-3 text-xs font-medium text-gray-400 uppercase">Fecha</th>
              <th className="px-6 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-600">
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="animate-pulse">
                  <td className="px-6 py-4"><div className="h-4 bg-surface-600 rounded w-32" /></td>
                  <td className="px-6 py-4"><div className="h-4 bg-surface-600 rounded w-40" /></td>
                  <td className="px-6 py-4"><div className="h-4 bg-surface-600 rounded w-16" /></td>
                  <td className="px-6 py-4"><div className="h-4 bg-surface-600 rounded w-16" /></td>
                  <td className="px-6 py-4"><div className="h-4 bg-surface-600 rounded w-20" /></td>
                  <td className="px-6 py-4"></td>
                </tr>
              ))
            ) : (
              filteredItems?.map((user: AdminUser) => (
                <tr key={user.id} className="hover:bg-surface-700">
                  <td className="px-6 py-4 text-sm font-medium text-white">
                    {user.first_name} {user.last_name}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-400">{user.email}</td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                      user.role === "admin"
                        ? "bg-red-100 text-red-700"
                        : user.role === "seller"
                        ? "bg-blue-100 text-blue-700"
                        : "bg-gray-100 text-gray-700"
                    }`}>
                      {user.role || "customer"}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${
                      user.is_active ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                    }`}>
                      {user.is_active ? <CheckCircle className="w-3 h-3" /> : <Ban className="w-3 h-3" />}
                      {user.is_active ? "Activo" : "Inactivo"}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-500">
                    {new Date(user.created_at).toLocaleDateString("es-AR")}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() =>
                          toggleMutation.mutate({
                            id: user.id,
                            data: { is_active: !user.is_active },
                          })
                        }
                        className={`p-1.5 rounded-lg transition ${
                          user.is_active
                            ? "text-gray-500 hover:text-red-500 hover:bg-red-500/10"
                            : "text-gray-500 hover:text-green-500 hover:bg-green-500/10"
                        }`}
                        title={user.is_active ? "Deshabilitar cliente" : "Habilitar cliente"}
                      >
                        {user.is_active ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                      </button>
                      <Link
                        to={`/admin/users/${user.id}`}
                        className="p-1.5 rounded-lg text-gray-500 hover:text-primary-600 hover:bg-primary-600/10 transition"
                        title="Editar cliente"
                      >
                        <Pencil className="w-4 h-4" />
                      </Link>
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
          <button
            disabled={!data.pagination.has_prev}
            onClick={() => setPage(page - 1)}
            className="px-4 py-2 border border-surface-500 text-gray-300 rounded-lg text-sm disabled:opacity-50"
          >
            Anterior
          </button>
          <span className="px-4 py-2 text-sm text-gray-400">
            {data.pagination.page} / {data.pagination.pages}
          </span>
          <button
            disabled={!data.pagination.has_next}
            onClick={() => setPage(page + 1)}
            className="px-4 py-2 border border-surface-500 text-gray-300 rounded-lg text-sm disabled:opacity-50"
          >
            Siguiente
          </button>
        </div>
      )}
    </div>
  );
}
