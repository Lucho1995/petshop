import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { CalendarPlus, ChevronRight, PawPrint } from "lucide-react";
import { appointmentsApi } from "@/api/appointments";
import StatusBadge from "@/components/appointments/StatusBadge";
import CancelAppointmentDialog from "@/components/appointments/CancelAppointmentDialog";
import {
  appointmentErrorMessage,
  formatLongDate,
  formatTime,
  petTypeLabel,
} from "@/utils/appointments";
import { cn } from "@/utils/cn";
import type { Appointment } from "@/types";

type Scope = "upcoming" | "past";

export default function MyAppointmentsPage() {
  const queryClient = useQueryClient();
  const [scope, setScope] = useState<Scope>("upcoming");
  const [page, setPage] = useState(1);
  const [cancelling, setCancelling] = useState<Appointment | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["appointments", "mine", scope, page],
    queryFn: () => appointmentsApi.mine(scope, page).then((r) => r.data),
  });

  const cancelMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => appointmentsApi.cancel(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["appointments"] });
      toast.success("Turno cancelado");
      setCancelling(null);
    },
    onError: (err) => toast.error(appointmentErrorMessage(err)),
  });

  const switchScope = (next: Scope) => {
    setScope(next);
    setPage(1);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h1 className="text-2xl font-bold text-white">Mis turnos</h1>
        <Link
          to="/turnos"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary-600 text-on-primary text-sm font-semibold hover:bg-primary-700 transition"
        >
          <CalendarPlus className="w-4 h-4" aria-hidden="true" /> Nuevo turno
        </Link>
      </div>

      <div className="flex gap-1 border-b border-surface-600 mb-6" role="tablist">
        {(["upcoming", "past"] as const).map((s) => (
          <button
            key={s}
            role="tab"
            aria-selected={scope === s}
            onClick={() => switchScope(s)}
            className={cn(
              "px-4 py-2 text-sm font-medium border-b-2 -mb-px transition",
              scope === s ? "border-primary-600 text-primary-500" : "border-transparent text-gray-400 hover:text-gray-200"
            )}
          >
            {s === "upcoming" ? "Próximos" : "Historial"}
          </button>
        ))}
      </div>

      {isLoading && (
        <div className="space-y-3">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="h-28 rounded-xl bg-surface-800 animate-pulse" />
          ))}
        </div>
      )}

      {isError && <p className="text-red-400">No pudimos cargar tus turnos. Intentá de nuevo más tarde.</p>}

      {data && data.items.length === 0 && (
        <div className="text-center py-16">
          <PawPrint className="w-12 h-12 text-gray-600 mx-auto mb-3" aria-hidden="true" />
          <p className="text-gray-400">
            {scope === "upcoming" ? "No tenés turnos próximos." : "Todavía no tenés turnos anteriores."}
          </p>
          {scope === "upcoming" && (
            <Link to="/turnos" className="text-primary-500 hover:underline text-sm mt-2 inline-block">
              Reservar un turno
            </Link>
          )}
        </div>
      )}

      <ul className="space-y-3">
        {data?.items.map((a) => (
          <li key={a.id} className="bg-surface-800 border border-surface-600 rounded-xl p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-white font-semibold">
                  {formatLongDate(a.start_at)} · {formatTime(a.start_at)} hs
                </p>
                <p className="text-sm text-gray-400 mt-1">
                  {a.vet.full_name}
                  {a.vet.specialty ? ` · ${a.vet.specialty}` : ""}
                </p>
                <p className="text-sm text-gray-400">
                  {a.pet_name} ({petTypeLabel(a.pet_type)}) · Código <span className="text-gray-200">{a.code}</span>
                </p>
              </div>
              <StatusBadge status={a.status} />
            </div>
            <div className="flex flex-wrap gap-2 mt-4 text-sm">
              <Link
                to={`/mis-turnos/${a.id}`}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-surface-500 text-gray-300 hover:bg-surface-700"
              >
                Ver comprobante <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              {a.can_modify && (
                <>
                  <Link
                    to={`/turnos/${a.vet.id}?reschedule=${a.id}`}
                    className="px-3 py-1.5 rounded-lg border border-surface-500 text-gray-300 hover:bg-surface-700"
                  >
                    Reprogramar
                  </Link>
                  <button
                    onClick={() => setCancelling(a)}
                    className="px-3 py-1.5 rounded-lg border border-red-500/40 text-red-400 hover:bg-red-500/10"
                  >
                    Cancelar
                  </button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>

      {data && data.pagination.pages > 1 && (
        <div className="flex items-center justify-center gap-4 mt-6 text-sm">
          <button
            disabled={!data.pagination.has_prev}
            onClick={() => setPage((p) => p - 1)}
            className="px-3 py-1.5 rounded-lg border border-surface-500 text-gray-300 disabled:opacity-40"
          >
            Anterior
          </button>
          <span className="text-gray-400">
            Página {data.pagination.page} de {data.pagination.pages}
          </span>
          <button
            disabled={!data.pagination.has_next}
            onClick={() => setPage((p) => p + 1)}
            className="px-3 py-1.5 rounded-lg border border-surface-500 text-gray-300 disabled:opacity-40"
          >
            Siguiente
          </button>
        </div>
      )}

      {cancelling && (
        <CancelAppointmentDialog
          code={cancelling.code}
          isLoading={cancelMutation.isPending}
          onClose={() => setCancelling(null)}
          onConfirm={(reason) => cancelMutation.mutate({ id: cancelling.id, reason })}
        />
      )}
    </div>
  );
}
