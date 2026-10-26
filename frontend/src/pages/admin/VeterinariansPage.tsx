import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { CalendarClock, Pencil, Plus, Power, Search, Trash2, X } from "lucide-react";
import { vetAdminApi } from "@/api/appointments";
import Button from "@/components/ui/Button";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import VetAvatar from "@/components/appointments/VetAvatar";
import VetForm, { type VetFormValues } from "@/components/appointments/VetForm";
import { WEEKDAYS, appointmentErrorMessage } from "@/utils/appointments";
import { cn } from "@/utils/cn";
import type { Veterinarian } from "@/types";

type StatusFilter = "all" | "active" | "inactive";

function scheduleSummary(vet: Veterinarian) {
  const days = [...new Set(vet.schedules.map((s) => s.weekday))].sort();
  return days.length ? days.map((d) => WEEKDAYS[d]!.slice(0, 3)).join(", ") : "Sin horarios";
}

const iconButton =
  "inline-flex h-10 w-10 items-center justify-center rounded-xl text-gray-400 transition hover:bg-surface-700 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent";

export default function VeterinariansPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [showCreate, setShowCreate] = useState(false);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [deleting, setDeleting] = useState<Veterinarian | null>(null);
  const [deactivating, setDeactivating] = useState<Veterinarian | null>(null);

  const { data: vets, isLoading, isError } = useQuery({
    queryKey: ["admin", "veterinarians"],
    queryFn: () => vetAdminApi.listVets().then((r) => r.data),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["admin", "veterinarians"] });
    queryClient.invalidateQueries({ queryKey: ["appointments", "vets"] });
  };

  const createMutation = useMutation({
    mutationFn: (data: VetFormValues) => vetAdminApi.createVet({ ...data }),
    onSuccess: (res) => {
      invalidate();
      toast.success("Profesional creado. Ahora cargá sus horarios.");
      navigate(`/admin/veterinarians/${res.data.id}`);
    },
    onError: (err) => toast.error(appointmentErrorMessage(err)),
  });

  const toggleMutation = useMutation({
    mutationFn: (vet: Veterinarian) => vetAdminApi.setVetActive(vet.id, !vet.is_active),
    onSuccess: (res) => {
      invalidate();
      setDeactivating(null);
      toast.success(res.data.is_active ? "Profesional activado" : "Profesional desactivado");
    },
    onError: (err) => toast.error(appointmentErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: (vet: Veterinarian) => vetAdminApi.deleteVet(vet.id),
    onSuccess: () => {
      invalidate();
      setDeleting(null);
      toast.success("Profesional eliminado");
    },
    onError: (err) => {
      setDeleting(null);
      toast.error(appointmentErrorMessage(err));
    },
  });

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (vets ?? []).filter((v) => {
      if (status === "active" && !v.is_active) return false;
      if (status === "inactive" && v.is_active) return false;
      if (!term) return true;
      return [v.full_name, v.license_number, v.specialty ?? ""].some((f) => f.toLowerCase().includes(term));
    });
  }, [vets, search, status]);

  const counts = {
    all: vets?.length ?? 0,
    active: vets?.filter((v) => v.is_active).length ?? 0,
    inactive: vets?.filter((v) => !v.is_active).length ?? 0,
  };

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Veterinarios</h1>
          <p className="text-sm text-gray-400">Profesionales que atienden turnos en la veterinaria.</p>
        </div>
        <Button onClick={() => setShowCreate(true)}>
          <Plus className="mr-1 h-4 w-4" aria-hidden="true" /> Nuevo profesional
        </Button>
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[16rem] flex-1 sm:max-w-sm">
          <label htmlFor="vet-search" className="sr-only">Buscar profesional</label>
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden="true" />
          <input
            id="vet-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Nombre, matrícula o especialidad"
            className="h-11 w-full rounded-2xl border border-surface-600 bg-surface-800 pl-9 pr-3 text-sm text-gray-200 placeholder:text-gray-500 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>
        <div className="flex rounded-xl border border-surface-600 p-1" role="group" aria-label="Filtrar por estado">
          {(
            [
              ["all", "Todos"],
              ["active", "Activos"],
              ["inactive", "Inactivos"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              onClick={() => setStatus(value)}
              aria-pressed={status === value}
              className={cn(
                "rounded-lg px-3 py-1.5 text-sm font-medium transition",
                status === value ? "bg-primary-600 text-on-primary" : "text-gray-400 hover:text-white"
              )}
            >
              {label} <span className="tabular-nums opacity-75">({counts[value]})</span>
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-surface-600 bg-surface-800">
        <table className="w-full text-sm">
          <thead className="border-b border-surface-600 bg-surface-700">
            <tr>
              <th scope="col" className="px-4 py-3 text-left font-medium text-gray-400">Profesional</th>
              <th scope="col" className="px-4 py-3 text-left font-medium text-gray-400">Matrícula</th>
              <th scope="col" className="px-4 py-3 text-left font-medium text-gray-400">Atiende</th>
              <th scope="col" className="px-4 py-3 text-left font-medium text-gray-400">Turnos</th>
              <th scope="col" className="px-4 py-3 text-left font-medium text-gray-400">Estado</th>
              <th scope="col" className="px-4 py-3"><span className="sr-only">Acciones</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-700">
            {isLoading &&
              Array.from({ length: 3 }).map((_, i) => (
                <tr key={i}>
                  <td colSpan={6} className="px-4 py-4">
                    <div className="h-10 animate-pulse rounded-lg bg-surface-700" />
                  </td>
                </tr>
              ))}
            {isError && (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-red-500">No se pudieron cargar los profesionales.</td></tr>
            )}
            {vets && filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-gray-400">
                  {vets.length === 0 ? (
                    <>
                      Todavía no hay profesionales.{" "}
                      <button onClick={() => setShowCreate(true)} className="font-semibold text-primary-600 hover:underline">
                        Crear el primero
                      </button>
                    </>
                  ) : (
                    "Ningún profesional coincide con la búsqueda."
                  )}
                </td>
              </tr>
            )}
            {filtered.map((vet) => {
              const hasHistory = (vet.total_appointments ?? 0) > 0;
              return (
                <tr key={vet.id} className="hover:bg-surface-700/50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <VetAvatar vet={vet} className="h-10 w-10 shrink-0 text-sm" />
                      <div className="min-w-0">
                        <Link to={`/admin/veterinarians/${vet.id}`} className="whitespace-nowrap font-medium text-white hover:text-primary-600">
                          {vet.full_name}
                        </Link>
                        <p className="text-xs text-gray-400">{vet.specialty || "Sin especialidad"} · {vet.slot_minutes} min</p>
                      </div>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-gray-300">{vet.license_number}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-gray-300">{scheduleSummary(vet)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-gray-300">
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <CalendarClock className="h-4 w-4 text-gray-400" aria-hidden="true" />
                      {vet.upcoming_appointments ?? 0} próximos
                    </span>
                    <p className="text-xs tabular-nums text-gray-400">{vet.total_appointments ?? 0} en total</p>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold",
                        vet.is_active ? "bg-tint-mint text-primary-600" : "bg-surface-700 text-gray-400"
                      )}
                    >
                      <span className={cn("h-1.5 w-1.5 rounded-full", vet.is_active ? "bg-primary-600" : "bg-gray-400")} aria-hidden="true" />
                      {vet.is_active ? "Activo" : "Inactivo"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <Link
                        to={`/admin/veterinarians/${vet.id}`}
                        aria-label={`Editar ${vet.full_name}`}
                        title="Editar datos, horarios y ausencias"
                        className={cn(iconButton, "hover:text-primary-600")}
                      >
                        <Pencil className="h-4 w-4" />
                      </Link>
                      <button
                        onClick={() => (vet.is_active ? setDeactivating(vet) : toggleMutation.mutate(vet))}
                        aria-label={vet.is_active ? `Desactivar ${vet.full_name}` : `Activar ${vet.full_name}`}
                        title={vet.is_active ? "Desactivar" : "Activar"}
                        className={cn(iconButton, vet.is_active ? "hover:text-amber-500" : "hover:text-green-500")}
                      >
                        <Power className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => setDeleting(vet)}
                        disabled={hasHistory}
                        aria-label={`Eliminar ${vet.full_name}`}
                        title={hasHistory ? "Tiene turnos registrados: desactivalo en lugar de eliminarlo" : "Eliminar"}
                        className={cn(iconButton, "hover:text-red-500")}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="new-vet-title">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-surface-600 bg-surface-800 p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 id="new-vet-title" className="text-lg font-semibold text-white">Nuevo profesional</h2>
              <button onClick={() => setShowCreate(false)} aria-label="Cerrar" className={iconButton}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <VetForm
              submitLabel="Crear profesional"
              isLoading={createMutation.isPending}
              onSubmit={(values) => createMutation.mutate(values)}
            />
          </div>
        </div>
      )}

      {deactivating && (
        <ConfirmDialog
          title={`Desactivar a ${deactivating.full_name}`}
          confirmLabel="Desactivar"
          isLoading={toggleMutation.isPending}
          onClose={() => setDeactivating(null)}
          onConfirm={() => toggleMutation.mutate(deactivating)}
        >
          Deja de aparecer en el sitio y no recibe nuevas reservas. Su historial se conserva y podés volver a activarlo
          cuando quieras.
        </ConfirmDialog>
      )}

      {deleting && (
        <ConfirmDialog
          title={`Eliminar a ${deleting.full_name}`}
          confirmLabel="Eliminar definitivamente"
          danger
          isLoading={deleteMutation.isPending}
          onClose={() => setDeleting(null)}
          onConfirm={() => deleteMutation.mutate(deleting)}
        >
          Se borran el profesional, sus horarios y sus ausencias. Esta acción no se puede deshacer.
        </ConfirmDialog>
      )}
    </div>
  );
}
