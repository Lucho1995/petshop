import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Save, User as UserIcon, CheckCircle, Ban, MapPin, Plus, Pencil, Trash2, X } from "lucide-react";
import toast from "react-hot-toast";
import { adminApi } from "@/api/admin";
import { petsApi } from "@/api/pets";
import PetAvatar from "@/components/pets/PetAvatar";
import { PET_STATUS, ageLabel } from "@/utils/pets";
import { petTypeLabel } from "@/utils/appointments";
import Button from "@/components/ui/Button";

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

interface AdminAddress {
  id: string;
  label: string;
  street: string;
  number: string;
  floor?: string;
  apartment?: string;
  city: string;
  state: string;
  zip_code: string;
  country?: string;
  is_default: boolean;
}

const emptyAddress = {
  label: "home",
  street: "",
  number: "",
  floor: "",
  apartment: "",
  city: "",
  state: "",
  zip_code: "",
  country: "Argentina",
  is_default: false,
};

const addressInputClass =
  "w-full px-3 py-2 border border-surface-600 bg-surface-800 text-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500";

/** The client's pets (read-only: owners manage their profiles). */
function PetsSection({ userId }: { userId: string }) {
  const { data: pets, isLoading } = useQuery({
    queryKey: ["admin", "users", userId, "pets"],
    queryFn: () => petsApi.ofUser(userId).then((r) => r.data),
  });

  return (
    <div className="bg-surface-800 rounded-2xl border border-surface-600 p-6 mt-6">
      <h2 className="text-lg font-semibold text-white mb-4">Mascotas</h2>
      {isLoading && <div className="h-16 animate-pulse rounded-xl bg-surface-700" />}
      {pets && pets.length === 0 && <p className="text-sm text-gray-400">No cargó mascotas.</p>}
      {pets && pets.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {pets.map((pet) => (
            <li key={pet.id} className="flex items-start gap-3 rounded-xl border border-surface-600 p-3">
              <PetAvatar pet={pet} className="h-12 w-12" />
              <div className="min-w-0 text-sm">
                <p className="font-semibold text-white">
                  {pet.name}
                  {pet.status !== "active" && <span className="ml-2 text-xs font-normal text-gray-400">({PET_STATUS[pet.status].label})</span>}
                </p>
                <p className="text-gray-400">{[petTypeLabel(pet.species), pet.breed, ageLabel(pet)].filter(Boolean).join(" · ")}</p>
                {pet.allergies && <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">Alergias: {pet.allergies}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AddressesSection({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ ...emptyAddress });

  const { data: addresses, isLoading } = useQuery<AdminAddress[]>({
    queryKey: ["admin", "users", userId, "addresses"],
    queryFn: () => adminApi.listUserAddresses(userId).then((r) => r.data),
  });

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["admin", "users", userId, "addresses"] });

  const resetForm = () => {
    setForm({ ...emptyAddress });
    setEditingId(null);
    setShowForm(false);
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        ...form,
        floor: form.floor || undefined,
        apartment: form.apartment || undefined,
      };
      return editingId
        ? adminApi.updateUserAddress(userId, editingId, payload)
        : adminApi.createUserAddress(userId, payload);
    },
    onSuccess: () => {
      invalidate();
      toast.success(editingId ? "Dirección actualizada" : "Dirección agregada");
      resetForm();
    },
    onError: () => toast.error("Error al guardar la dirección"),
  });

  const deleteMutation = useMutation({
    mutationFn: (addressId: string) => adminApi.deleteUserAddress(userId, addressId),
    onSuccess: () => {
      invalidate();
      toast.success("Dirección eliminada");
    },
    onError: () => toast.error("Error al eliminar la dirección"),
  });

  const startEdit = (addr: AdminAddress) => {
    setForm({
      label: addr.label || "home",
      street: addr.street,
      number: addr.number,
      floor: addr.floor || "",
      apartment: addr.apartment || "",
      city: addr.city,
      state: addr.state,
      zip_code: addr.zip_code,
      country: addr.country || "Argentina",
      is_default: addr.is_default,
    });
    setEditingId(addr.id);
    setShowForm(true);
  };

  return (
    <div className="bg-surface-800 rounded-2xl border border-surface-600 p-6 mt-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-white">Direcciones</h2>
        {!showForm && (
          <Button size="sm" onClick={() => setShowForm(true)}>
            <Plus className="w-4 h-4 mr-1" />
            Agregar
          </Button>
        )}
      </div>

      {/* Address form (create / edit) */}
      {showForm && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="border border-surface-600 rounded-lg p-4 mb-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">
              {editingId ? "Editar dirección" : "Nueva dirección"}
            </h3>
            <button type="button" onClick={resetForm} className="text-gray-500 hover:text-gray-300">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1">Etiqueta</label>
              <input value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} className={addressInputClass} placeholder="home, trabajo..." />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1">Calle *</label>
              <input required value={form.street} onChange={(e) => setForm({ ...form, street: e.target.value })} className={addressInputClass} />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1">Número *</label>
              <input required value={form.number} onChange={(e) => setForm({ ...form, number: e.target.value })} className={addressInputClass} />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1">Piso</label>
              <input value={form.floor} onChange={(e) => setForm({ ...form, floor: e.target.value })} className={addressInputClass} />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1">Depto</label>
              <input value={form.apartment} onChange={(e) => setForm({ ...form, apartment: e.target.value })} className={addressInputClass} />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1">Ciudad *</label>
              <input required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className={addressInputClass} />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1">Provincia *</label>
              <input required value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className={addressInputClass} />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1">Código postal *</label>
              <input required value={form.zip_code} onChange={(e) => setForm({ ...form, zip_code: e.target.value })} className={addressInputClass} />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1">País</label>
              <input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} className={addressInputClass} />
            </div>
          </div>
          <div className="flex items-center justify-between pt-1">
            <label className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_default}
                onChange={(e) => setForm({ ...form, is_default: e.target.checked })}
                className="w-4 h-4 accent-primary-600"
              />
              Dirección principal
            </label>
            <div className="flex gap-2">
              <Button type="button" size="sm" variant="outline" onClick={resetForm}>
                Cancelar
              </Button>
              <Button type="submit" size="sm" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? "Guardando..." : "Guardar"}
              </Button>
            </div>
          </div>
        </form>
      )}

      {/* Address list */}
      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="h-16 bg-surface-700 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : !addresses?.length ? (
        !showForm && <p className="text-sm text-gray-500">Este cliente no tiene direcciones guardadas.</p>
      ) : (
        <ul className="space-y-3">
          {addresses.map((addr) => (
            <li
              key={addr.id}
              className="flex items-start justify-between gap-3 border border-surface-600 rounded-lg p-4"
            >
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-gray-500 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-white">
                    {addr.street} {addr.number}
                    {addr.floor && `, Piso ${addr.floor}`}
                    {addr.apartment && ` Dto ${addr.apartment}`}
                  </p>
                  <p className="text-xs text-gray-400">
                    {addr.city}, {addr.state} - CP {addr.zip_code} · {addr.country}
                  </p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-xs px-1.5 py-0.5 bg-surface-700 text-gray-300 rounded capitalize">
                      {addr.label}
                    </span>
                    {addr.is_default && (
                      <span className="text-xs text-primary-600 font-medium">Principal</span>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() => startEdit(addr)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-gray-400 transition hover:bg-surface-700 hover:text-primary-600"
                  title="Editar dirección"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  onClick={() => {
                    if (window.confirm("¿Eliminar esta dirección?")) {
                      deleteMutation.mutate(addr.id);
                    }
                  }}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-gray-400 transition hover:bg-surface-700 hover:text-red-500"
                  title="Eliminar dirección"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function UserEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: user, isLoading } = useQuery<AdminUser>({
    queryKey: ["admin", "users", id],
    queryFn: () => adminApi.getUser(id!).then((r) => r.data),
    enabled: !!id,
  });

  const [form, setForm] = useState({
    first_name: "",
    last_name: "",
    phone: "",
    is_active: true,
    is_verified: false,
  });

  useEffect(() => {
    if (user) {
      setForm({
        first_name: user.first_name || "",
        last_name: user.last_name || "",
        phone: user.phone || "",
        is_active: user.is_active,
        is_verified: user.is_verified,
      });
    }
  }, [user]);

  const saveMutation = useMutation({
    mutationFn: () => adminApi.updateUser(id!, { ...form }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      toast.success("Cliente actualizado");
      navigate("/admin/users");
    },
    onError: () => toast.error("Error al guardar los cambios"),
  });

  if (isLoading) {
    return (
      <div className="max-w-2xl">
        <div className="bg-surface-800 rounded-2xl border border-surface-600 p-6 animate-pulse space-y-4">
          <div className="h-6 bg-surface-600 rounded w-1/3" />
          <div className="h-10 bg-surface-600 rounded" />
          <div className="h-10 bg-surface-600 rounded" />
          <div className="h-10 bg-surface-600 rounded" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div>
        <p className="text-gray-400">Cliente no encontrado.</p>
        <Link to="/admin/users" className="text-primary-600 hover:underline text-sm">
          Volver a usuarios
        </Link>
      </div>
    );
  }

  const inputClass =
    "w-full px-3 py-2 border border-surface-600 bg-surface-800 text-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500";

  return (
    <div className="max-w-2xl">
      <div className="flex items-center gap-3 mb-6">
        <Link
          to="/admin/users"
          className="p-2 text-gray-400 hover:text-primary-600 hover:bg-surface-800 rounded-lg transition"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight text-white">Editar cliente</h1>
      </div>

      {/* Read-only info */}
      <div className="bg-surface-800 rounded-2xl border border-surface-600 p-6 mb-6">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 bg-primary-100 text-primary-600 rounded-full flex items-center justify-center shrink-0">
            <UserIcon className="w-7 h-7" />
          </div>
          <div>
            <p className="text-white font-semibold">{user.email}</p>
            <div className="flex items-center gap-2 mt-1">
              <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                user.role === "admin"
                  ? "bg-red-100 text-red-700"
                  : user.role === "seller"
                  ? "bg-blue-100 text-blue-700"
                  : "bg-gray-100 text-gray-700"
              }`}>
                {({ admin: "Administrador", seller: "Vendedor", customer: "Cliente", vet: "Veterinario/a" } as Record<string, string>)[user.role || "customer"] ?? user.role}
              </span>
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${
                form.is_active ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
              }`}>
                {form.is_active ? <CheckCircle className="w-3 h-3" /> : <Ban className="w-3 h-3" />}
                {form.is_active ? "Activo" : "Inactivo"}
              </span>
              <span className="text-xs text-gray-500">
                Alta: {new Date(user.created_at).toLocaleDateString("es-AR")}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Edit form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveMutation.mutate();
        }}
        className="bg-surface-800 rounded-2xl border border-surface-600 p-6 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Nombre</label>
            <input
              required
              value={form.first_name}
              onChange={(e) => setForm({ ...form, first_name: e.target.value })}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Apellido</label>
            <input
              required
              value={form.last_name}
              onChange={(e) => setForm({ ...form, last_name: e.target.value })}
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1">Teléfono</label>
          <input
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className={inputClass}
            placeholder="+54 11 ..."
          />
        </div>

        <div className="flex items-center gap-6 pt-2">
          <label className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
              className="w-4 h-4 accent-primary-600"
            />
            Cuenta activa
          </label>
          <label className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer">
            <input
              type="checkbox"
              checked={form.is_verified}
              onChange={(e) => setForm({ ...form, is_verified: e.target.checked })}
              className="w-4 h-4 accent-primary-600"
            />
            Email verificado
          </label>
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-surface-600">
          <Button type="button" variant="outline" onClick={() => navigate("/admin/users")}>
            Cancelar
          </Button>
          <Button type="submit" disabled={saveMutation.isPending}>
            <Save className="w-4 h-4 mr-2" />
            {saveMutation.isPending ? "Guardando..." : "Guardar cambios"}
          </Button>
        </div>
      </form>

      {/* Addresses */}
      <AddressesSection userId={user.id} />

      <PetsSection userId={user.id} />
    </div>
  );
}
