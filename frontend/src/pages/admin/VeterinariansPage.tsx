import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Pencil, Plus, Power, X } from "lucide-react";
import { vetAdminApi } from "@/api/appointments";
import Button from "@/components/ui/Button";
import VetForm, { type VetFormValues } from "@/components/appointments/VetForm";
import { WEEKDAYS, appointmentErrorMessage } from "@/utils/appointments";
import type { Veterinarian } from "@/types";

function scheduleSummary(vet: Veterinarian) {
  const days = [...new Set(vet.schedules.map((s) => s.weekday))].sort();
  return days.length ? days.map((d) => WEEKDAYS[d]!.slice(0, 3)).join(", ") : "Sin horarios";
}

export default function VeterinariansPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [showCreate, setShowCreate] = useState(false);

  const { data: vets, isLoading } = useQuery({
    queryKey: ["admin", "veterinarians"],
    queryFn: () => vetAdminApi.listVets().then((r) => r.data),
  });

  const createMutation = useMutation({
    mutationFn: (data: VetFormValues) => vetAdminApi.createVet({ ...data }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "veterinarians"] });
      toast.success("Profesional creado. Ahora cargá sus horarios.");
      navigate(`/admin/veterinarians/${res.data.id}`);
    },
    onError: (err) => toast.error(appointmentErrorMessage(err)),
  });

  const toggleMutation = useMutation({
    mutationFn: (vet: Veterinarian) => vetAdminApi.setVetActive(vet.id, !vet.is_active),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "veterinarians"] });
      queryClient.invalidateQueries({ queryKey: ["appointments", "vets"] });
      toast.success(res.data.is_active ? "Profesional activado" : "Profesional desactivado");
    },
    onError: (err) => toast.error(appointmentErrorMessage(err)),
  });

  return (
    <div className="p-4 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h1 className="text-2xl font-bold text-white">Veterinarios</h1>
        <Button onClick={() => setShowCreate(true)}>
          <Plus className="w-4 h-4 mr-1" aria-hidden="true" /> Nuevo profesional
        </Button>
      </div>

      <div className="bg-surface-800 rounded-xl border border-surface-600 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-surface-700 border-b border-surface-600">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-gray-400">Profesional</th>
              <th className="text-left px-4 py-3 font-medium text-gray-400">Matrícula</th>
              <th className="text-left px-4 py-3 font-medium text-gray-400">Turno</th>
              <th className="text-left px-4 py-3 font-medium text-gray-400">Atiende</th>
              <th className="text-left px-4 py-3 font-medium text-gray-400">Estado</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-700">
            {isLoading && (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-gray-500">Cargando…</td></tr>
            )}
            {vets?.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-gray-500">Todavía no hay profesionales.</td></tr>
            )}
            {vets?.map((vet) => (
              <tr key={vet.id} className="hover:bg-surface-700/50">
                <td className="px-4 py-3">
                  <p className="text-white font-medium whitespace-nowrap">{vet.full_name}</p>
                  {vet.specialty && <p className="text-gray-500 text-xs">{vet.specialty}</p>}
                </td>
                <td className="px-4 py-3 text-gray-300 whitespace-nowrap">{vet.license_number}</td>
                <td className="px-4 py-3 text-gray-300 whitespace-nowrap">{vet.slot_minutes} min</td>
                <td className="px-4 py-3 text-gray-300 whitespace-nowrap">{scheduleSummary(vet)}</td>
                <td className="px-4 py-3">
                  <span className={vet.is_active ? "text-green-400" : "text-gray-500"}>
                    {vet.is_active ? "Activo" : "Inactivo"}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    <Link
                      to={`/admin/veterinarians/${vet.id}`}
                      aria-label={`Editar ${vet.full_name}`}
                      className="p-2 text-gray-400 hover:text-primary-600"
                    >
                      <Pencil className="w-4 h-4" />
                    </Link>
                    <button
                      onClick={() => toggleMutation.mutate(vet)}
                      aria-label={vet.is_active ? `Desactivar ${vet.full_name}` : `Activar ${vet.full_name}`}
                      className={vet.is_active ? "p-2 text-gray-400 hover:text-red-400" : "p-2 text-gray-400 hover:text-green-400"}
                    >
                      <Power className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4" role="dialog" aria-modal="true" aria-labelledby="new-vet-title">
          <div className="bg-surface-800 border border-surface-600 rounded-xl shadow-xl p-6 max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 id="new-vet-title" className="text-lg font-semibold text-white">Nuevo profesional</h2>
              <button onClick={() => setShowCreate(false)} aria-label="Cerrar" className="text-gray-400 hover:text-white">
                <X className="w-5 h-5" />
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
    </div>
  );
}
