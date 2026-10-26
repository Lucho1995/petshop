import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Pencil, UserCheck, UserX } from "lucide-react";
import { adminApi } from "@/api/admin";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import {
  ActiveBadge,
  Badge,
  PageHeader,
  Pagination,
  SearchInput,
  TableEmpty,
  TableSkeleton,
  Toolbar,
  type Tone,
} from "@/components/admin/ui";
import { field, iconButton, table } from "@/components/admin/styles";
import { formatOrderDate } from "@/utils/orders";
import { useDebounced } from "@/utils/useDebounced";
import { cn } from "@/utils/cn";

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

const ROLES: Record<string, { label: string; tone: Tone }> = {
  admin: { label: "Administrador", tone: "danger" },
  seller: { label: "Vendedor", tone: "info" },
  vet: { label: "Veterinario/a", tone: "brand" },
  customer: { label: "Cliente", tone: "neutral" },
};

export default function UsersPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [toggling, setToggling] = useState<AdminUser | null>(null);
  const debounced = useDebounced(search);

  const params = { page, per_page: 20, search: debounced || undefined, status: status || undefined };
  const { data, isLoading, isFetching, isError } = useQuery({
    queryKey: ["admin", "users", params],
    queryFn: () => adminApi.listUsers(params).then((r) => r.data),
    placeholderData: (prev) => prev,
  });

  const toggleMutation = useMutation({
    mutationFn: (user: AdminUser) => adminApi.updateUser(user.id, { is_active: !user.is_active }),
    onSuccess: (_res, user) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      toast.success(user.is_active ? "Usuario deshabilitado" : "Usuario habilitado");
      setToggling(null);
    },
    onError: () => toast.error("No se pudo actualizar el usuario"),
  });

  const items: AdminUser[] = data?.items ?? [];

  return (
    <>
      <PageHeader title="Usuarios" description="Clientes, vendedores y administradores registrados." />

      <Toolbar>
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Nombre o email"
          label="Buscar usuarios"
        />
        <div className="w-44">
          <label htmlFor="user-status" className="sr-only">Filtrar</label>
          <select
            id="user-status"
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
            <option value="customer">Clientes</option>
            <option value="seller">Vendedores</option>
            <option value="vet">Veterinarios</option>
            <option value="admin">Administradores</option>
          </select>
        </div>
      </Toolbar>

      <div className={table.wrapper}>
        <table className={table.table}>
          <thead className={table.thead}>
            <tr>
              <th scope="col" className={table.th}>Usuario</th>
              <th scope="col" className={table.th}>Rol</th>
              <th scope="col" className={table.th}>Estado</th>
              <th scope="col" className={table.th}>Alta</th>
              <th scope="col" className={table.th}><span className="sr-only">Acciones</span></th>
            </tr>
          </thead>
          <tbody className={cn(table.tbody, isFetching && !isLoading && "opacity-60")}>
            {isLoading && <TableSkeleton cols={5} />}
            {isError && <TableEmpty cols={5}>No se pudieron cargar los usuarios.</TableEmpty>}
            {data && items.length === 0 && (
              <TableEmpty cols={5}>{debounced || status ? "Ningún usuario coincide con el filtro." : "Todavía no hay usuarios."}</TableEmpty>
            )}
            {items.map((user) => {
              const role = ROLES[user.role ?? "customer"] ?? ROLES.customer!;
              const initials = `${user.first_name[0] ?? ""}${user.last_name[0] ?? ""}`.toUpperCase();
              return (
                <tr key={user.id} className={table.tr}>
                  <td className={table.td}>
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-700 text-xs font-bold text-gray-300">
                        {initials}
                      </span>
                      <div className="min-w-0">
                        <Link to={`/admin/users/${user.id}`} className="font-medium text-white hover:text-primary-600">
                          {user.first_name} {user.last_name}
                        </Link>
                        <p className="truncate text-xs text-gray-400">{user.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className={table.td}><Badge tone={role.tone}>{role.label}</Badge></td>
                  <td className={table.td}><ActiveBadge active={user.is_active} /></td>
                  <td className={cn(table.td, "whitespace-nowrap tabular-nums")}>{formatOrderDate(user.created_at)}</td>
                  <td className={table.td}>
                    <div className="flex justify-end gap-1">
                      <Link to={`/admin/users/${user.id}`} aria-label={`Editar ${user.first_name} ${user.last_name}`} title="Editar" className={cn(iconButton, "hover:text-primary-600")}>
                        <Pencil className="h-4 w-4" />
                      </Link>
                      <button
                        onClick={() => (user.is_active ? setToggling(user) : toggleMutation.mutate(user))}
                        aria-label={user.is_active ? `Deshabilitar ${user.email}` : `Habilitar ${user.email}`}
                        title={user.is_active ? "Deshabilitar" : "Habilitar"}
                        className={cn(iconButton, user.is_active ? "hover:text-red-500" : "hover:text-green-500")}
                      >
                        {user.is_active ? <UserX className="h-4 w-4" /> : <UserCheck className="h-4 w-4" />}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Pagination pagination={data?.pagination} onPage={setPage} />

      {toggling && (
        <ConfirmDialog
          title={`Deshabilitar a ${toggling.first_name} ${toggling.last_name}`}
          confirmLabel="Deshabilitar"
          danger
          isLoading={toggleMutation.isPending}
          onClose={() => setToggling(null)}
          onConfirm={() => toggleMutation.mutate(toggling)}
        >
          No va a poder iniciar sesión ni comprar hasta que lo vuelvas a habilitar. Sus pedidos y datos se conservan.
        </ConfirmDialog>
      )}
    </>
  );
}
