import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { ArrowRight, Ticket, Bell, CalendarDays, ChevronRight, MapPin, Package, Plus, PawPrint, ShoppingBag, User, X } from "lucide-react";
import { usersApi } from "@/api/users";
import { petsApi } from "@/api/pets";
import PetAvatar from "@/components/pets/PetAvatar";
import { ordersApi } from "@/api/orders";
import { useAppSelector } from "@/store/hooks";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import { formatMoney, formatOrderDate, orderStatus } from "@/utils/orders";
import { cn } from "@/utils/cn";
import type { Address } from "@/types";

const RECENT_ORDERS = 10;

const ROLE_LABELS: Record<string, string> = { customer: "Cliente", seller: "Vendedor", admin: "Administrador", vet: "Veterinario/a" };

const QUICK_LINKS = [
  { to: "/orders", label: "Mis pedidos", icon: Package },
  { to: "/mis-mascotas", label: "Mis mascotas", icon: PawPrint },
  { to: "/mis-turnos", label: "Mis turnos", icon: CalendarDays },
  { to: "/mis-cupones", label: "Mis cupones", icon: Ticket },
  { to: "/notifications", label: "Notificaciones", icon: Bell },
];

type AddressForm = Omit<Address, "id">;

function AddAddressDialog({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const { register, handleSubmit, formState: { errors } } = useForm<AddressForm>({
    defaultValues: { label: "Casa", country: "Argentina", is_default: false },
  });

  const mutation = useMutation({
    mutationFn: (data: AddressForm) => usersApi.addAddress(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["addresses"] });
      toast.success("Dirección agregada");
      onClose();
    },
    onError: () => toast.error("No se pudo guardar la dirección. Revisá los datos."),
  });

  const submit = handleSubmit((v) =>
    mutation.mutate({
      ...v,
      floor: v.floor?.trim() || undefined,
      apartment: v.apartment?.trim() || undefined,
    })
  );

  const req = (msg: string) => ({ required: msg });

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-black/50 px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="address-title"
      onKeyDown={(e) => e.key === "Escape" && onClose()}
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-surface-600 bg-surface-800 p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="address-title" className="text-lg font-semibold text-white">Nueva dirección</h2>
          <button onClick={onClose} aria-label="Cerrar" className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-gray-400 hover:bg-surface-700">
            <X className="h-5 w-5" />
          </button>
        </div>
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Input id="label" label="Nombre (ej: Casa, Trabajo)" autoFocus {...register("label", { maxLength: { value: 50, message: "Máx. 50" } })} error={errors.label?.message} />
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <Input id="street" label="Calle" autoComplete="address-line1" {...register("street", req("Ingresá la calle"))} error={errors.street?.message} />
            </div>
            <Input id="number" label="Número" {...register("number", req("Requerido"))} error={errors.number?.message} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input id="floor" label="Piso (opcional)" {...register("floor", { maxLength: { value: 10, message: "Máx. 10" } })} error={errors.floor?.message} />
            <Input id="apartment" label="Depto (opcional)" {...register("apartment", { maxLength: { value: 10, message: "Máx. 10" } })} error={errors.apartment?.message} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input id="city" label="Ciudad" autoComplete="address-level2" {...register("city", req("Ingresá la ciudad"))} error={errors.city?.message} />
            <Input id="state" label="Provincia" autoComplete="address-level1" {...register("state", req("Ingresá la provincia"))} error={errors.state?.message} />
          </div>
          <Input id="zip_code" label="Código postal" autoComplete="postal-code" {...register("zip_code", req("Ingresá el código postal"))} error={errors.zip_code?.message} />
          <label className="flex items-center gap-2 text-sm text-gray-300">
            <input type="checkbox" className="h-4 w-4 accent-primary-600" {...register("is_default")} />
            Usar como dirección principal
          </label>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button>
            <Button type="submit" isLoading={mutation.isPending}>Guardar dirección</Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  const { user } = useAppSelector((s) => s.auth);
  const [addingAddress, setAddingAddress] = useState(false);

  const { data: addresses, isLoading: loadingAddresses } = useQuery({
    queryKey: ["addresses"],
    queryFn: () => usersApi.listAddresses().then((r) => r.data),
  });

  const { data: orders, isLoading: loadingOrders, isError: ordersError } = useQuery({
    queryKey: ["orders", "recent", RECENT_ORDERS],
    queryFn: () => ordersApi.list(1, RECENT_ORDERS).then((r) => r.data),
  });

  const { data: pets, isLoading: loadingPets } = useQuery({
    queryKey: ["pets"],
    queryFn: () => petsApi.list().then((r) => r.data),
  });
  const activePets = pets?.filter((p) => p.status === "active") ?? [];

  const totalOrders = orders?.pagination.total ?? 0;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="mb-6 text-2xl font-bold text-white">Mi perfil</h1>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {/* User info */}
        <section className="flex items-center gap-4 rounded-2xl border border-surface-600 bg-surface-800 p-6 md:col-span-2">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-tint-mint text-primary-600">
            <User className="h-8 w-8" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold text-white">
              {user?.first_name} {user?.last_name}
            </h2>
            <p className="truncate text-sm text-gray-400">{user?.email}</p>
            <span className="mt-1 inline-block rounded-full bg-tint-mint px-2.5 py-0.5 text-xs font-semibold text-primary-600">
              {ROLE_LABELS[user?.role ?? ""] ?? user?.role}
            </span>
          </div>
        </section>

        {/* Quick links */}
        <nav aria-label="Accesos rápidos" className="grid gap-3">
          {QUICK_LINKS.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className="group flex items-center gap-3 rounded-2xl border border-surface-600 bg-surface-800 px-4 py-3.5 transition hover:border-primary-600/50"
            >
              <Icon className="h-5 w-5 text-primary-600" aria-hidden="true" />
              <span className="flex-1 font-medium text-gray-200">{label}</span>
              <ChevronRight className="h-4 w-4 text-gray-400 transition group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
          ))}
        </nav>
      </div>

      {/* Pets */}
      <section className="mt-10" aria-labelledby="pets-title">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="pets-title" className="text-lg font-semibold text-white">Mis mascotas</h2>
          {activePets.length > 0 && (
            <Link to="/mis-mascotas" className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm font-semibold text-primary-600 hover:bg-surface-800">
              Ver todas <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
        </div>
        {loadingPets ? (
          <div className="h-28 animate-pulse rounded-2xl bg-surface-700" />
        ) : (
          <ul className="-mx-1 flex gap-4 overflow-x-auto px-1 pb-2 pt-1">
            {activePets.map((pet) => (
              <li key={pet.id} className="shrink-0">
                <Link to={`/mis-mascotas/${pet.id}`} className="group flex w-24 flex-col items-center gap-2 text-center">
                  <PetAvatar pet={pet} className="h-20 w-20 ring-2 ring-surface-600 transition group-hover:ring-primary-600" />
                  <span className="w-full truncate text-sm font-medium text-gray-200 group-hover:text-primary-600">{pet.name}</span>
                </Link>
              </li>
            ))}
            <li className="shrink-0">
              <Link to="/mis-mascotas/nueva" className="group flex w-24 flex-col items-center gap-2 text-center">
                <span className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-dashed border-surface-500 text-gray-400 transition group-hover:border-primary-600 group-hover:text-primary-600">
                  <Plus className="h-7 w-7" aria-hidden="true" />
                </span>
                <span className="text-sm font-medium text-gray-400 group-hover:text-primary-600">Agregar</span>
              </Link>
            </li>
          </ul>
        )}
        {pets && activePets.length === 0 && (
          <p className="mt-2 text-sm text-gray-400">Cargá a tus mascotas para reservar turnos más rápido y tener su historial en un solo lugar.</p>
        )}
      </section>

      {/* Addresses */}
      <section className="mt-10" aria-labelledby="addresses-title">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="addresses-title" className="text-lg font-semibold text-white">Mis direcciones</h2>
          <button
            onClick={() => setAddingAddress(true)}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm font-semibold text-primary-600 hover:bg-surface-800"
          >
            <Plus className="h-4 w-4" aria-hidden="true" /> Agregar dirección
          </button>
        </div>

        {loadingAddresses ? (
          <div className="h-24 animate-pulse rounded-2xl bg-surface-700" />
        ) : addresses && addresses.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {addresses.map((addr) => (
              <div key={addr.id} className="flex items-start gap-3 rounded-2xl border border-surface-600 bg-surface-800 p-4">
                <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-gray-400" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="font-medium capitalize text-white">{addr.label}</p>
                  <p className="text-sm text-gray-400">
                    {addr.street} {addr.number}
                    {addr.floor && `, Piso ${addr.floor}`}
                    {addr.apartment && ` Dto ${addr.apartment}`}
                  </p>
                  <p className="text-sm text-gray-400">
                    {addr.city}, {addr.state} - CP {addr.zip_code}
                  </p>
                  {addr.is_default && (
                    <span className="mt-1 inline-block text-xs font-semibold text-primary-600">Dirección principal</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-surface-600 p-6 text-sm text-gray-400">
            No tenés direcciones guardadas. Agregá una para agilizar tus compras.
          </p>
        )}
      </section>

      {/* Recent orders */}
      <section className="mt-10" aria-labelledby="orders-title">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="orders-title" className="text-lg font-semibold text-white">Mis últimos pedidos</h2>
            {totalOrders > 0 && (
              <p className="text-sm text-gray-400">
                {totalOrders > RECENT_ORDERS
                  ? `Mostrando los ${RECENT_ORDERS} más recientes de ${totalOrders}`
                  : `${totalOrders} ${totalOrders === 1 ? "pedido" : "pedidos"}`}
              </p>
            )}
          </div>
          {totalOrders > 0 && (
            <Link
              to="/orders"
              className="inline-flex items-center gap-1.5 rounded-xl border border-surface-500 px-4 py-2 text-sm font-semibold text-gray-200 transition hover:border-primary-600 hover:text-primary-600"
            >
              Ver todos los pedidos <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
        </div>

        {loadingOrders && (
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-16 animate-pulse rounded-2xl bg-surface-700" />
            ))}
          </div>
        )}

        {ordersError && <p className="text-sm text-red-500">No pudimos cargar tus pedidos. Intentá de nuevo más tarde.</p>}

        {orders && orders.items.length === 0 && (
          <div className="rounded-2xl border border-dashed border-surface-600 p-8 text-center">
            <ShoppingBag className="mx-auto h-10 w-10 text-gray-400" aria-hidden="true" />
            <p className="mt-3 text-gray-300">Todavía no hiciste ningún pedido.</p>
            <Link to="/products" className="mt-3 inline-flex items-center gap-1 font-semibold text-primary-600 hover:underline">
              Ir a la tienda <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        )}

        {orders && orders.items.length > 0 && (
          <ul className="divide-y divide-surface-700 overflow-hidden rounded-2xl border border-surface-600 bg-surface-800">
            {orders.items.map((order) => {
              const status = orderStatus(order.status);
              const units = order.items.reduce((n, i) => n + i.quantity, 0);
              return (
                <li key={order.id}>
                  <Link
                    to={`/orders/${order.id}`}
                    className="group flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-4 transition hover:bg-surface-700/60 sm:flex-nowrap sm:px-5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-white">#{order.order_number}</p>
                      <p className="text-sm text-gray-400">
                        {formatOrderDate(order.created_at)} · {units} {units === 1 ? "producto" : "productos"}
                      </p>
                    </div>
                    <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", status.color)}>{status.label}</span>
                    <p className="w-full font-semibold tabular-nums text-white sm:w-32 sm:text-right">
                      {formatMoney(order.total, order.currency)}
                    </p>
                    <ChevronRight className="hidden h-5 w-5 text-gray-400 transition group-hover:translate-x-0.5 sm:block" aria-hidden="true" />
                    <span className="sr-only">Ver detalle del pedido</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {addingAddress && <AddAddressDialog onClose={() => setAddingAddress(false)} />}
    </div>
  );
}
