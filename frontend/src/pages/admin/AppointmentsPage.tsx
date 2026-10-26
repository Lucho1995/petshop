import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Mail, Phone, X } from "lucide-react";
import { vetAdminApi } from "@/api/appointments";
import Button from "@/components/ui/Button";
import StatusBadge from "@/components/appointments/StatusBadge";
import CancelAppointmentDialog from "@/components/appointments/CancelAppointmentDialog";
import {
  STATUS_STYLES,
  appointmentErrorMessage,
  clinicToday,
  formatLongDate,
  formatTime,
  petTypeLabel,
} from "@/utils/appointments";
import type { Appointment, AppointmentStatus } from "@/types";

const filterClass =
  "px-3 py-2 border border-surface-500 rounded-lg text-sm bg-surface-800 text-gray-200 focus:outline-none focus:ring-2 focus:ring-primary-500";

export default function AdminAppointmentsPage() {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const [filters, setFilters] = useState({
    date_from: clinicToday(),
    date_to: "",
    vet_id: searchParams.get("vet_id") ?? "",
    status: "",
    search: "",
  });
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Appointment | null>(null);
  const [cancelling, setCancelling] = useState<Appointment | null>(null);
  const [notes, setNotes] = useState("");

  const setFilter = (key: keyof typeof filters, value: string) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  };

  const params = Object.fromEntries(Object.entries({ ...filters, page }).filter(([, v]) => v !== ""));
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "appointments", params],
    queryFn: () => vetAdminApi.listAppointments(params).then((r) => r.data),
  });

  const { data: vets } = useQuery({
    queryKey: ["admin", "veterinarians"],
    queryFn: () => vetAdminApi.listVets().then((r) => r.data),
  });

  const refresh = (updated?: Appointment) => {
    queryClient.invalidateQueries({ queryKey: ["admin", "appointments"] });
    queryClient.invalidateQueries({ queryKey: ["appointments"] });
    if (updated && selected?.id === updated.id) setSelected(updated);
  };

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: { status?: string; admin_notes?: string | null } }) =>
      vetAdminApi.updateAppointment(id, data),
    onSuccess: (res) => {
      refresh(res.data);
      toast.success("Turno actualizado");
    },
    onError: (err) => toast.error(appointmentErrorMessage(err)),
  });

  const cancelMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => vetAdminApi.cancelAppointment(id, reason),
    onSuccess: (res) => {
      refresh(res.data);
      setCancelling(null);
      toast.success("Turno cancelado. Se avisó al cliente por email.");
    },
    onError: (err) => toast.error(appointmentErrorMessage(err)),
  });

  const open = (a: Appointment) => {
    setSelected(a);
    setNotes(a.admin_notes ?? "");
  };

  const hasStarted = (a: Appointment) => new Date(a.start_at) <= new Date();

  return (
    <div>
      <div className="mb-6"><h1 className="text-2xl font-semibold tracking-tight text-white">Turnos</h1><p className="mt-1 text-sm text-gray-400">Agenda de la veterinaria. Abrí un turno para ver el contacto, cerrarlo o cancelarlo.</p></div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-6">
        <div>
          <label htmlFor="f-from" className="block text-xs text-gray-400 mb-1">Desde</label>
          <input id="f-from" type="date" value={filters.date_from} onChange={(e) => setFilter("date_from", e.target.value)} className={filterClass} />
        </div>
        <div>
          <label htmlFor="f-to" className="block text-xs text-gray-400 mb-1">Hasta</label>
          <input id="f-to" type="date" value={filters.date_to} onChange={(e) => setFilter("date_to", e.target.value)} className={filterClass} />
        </div>
        <div>
          <label htmlFor="f-vet" className="block text-xs text-gray-400 mb-1">Profesional</label>
          <select id="f-vet" value={filters.vet_id} onChange={(e) => setFilter("vet_id", e.target.value)} className={filterClass}>
            <option value="">Todos</option>
            {vets?.map((v) => <option key={v.id} value={v.id}>{v.full_name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="f-status" className="block text-xs text-gray-400 mb-1">Estado</label>
          <select id="f-status" value={filters.status} onChange={(e) => setFilter("status", e.target.value)} className={filterClass}>
            <option value="">Todos</option>
            {(Object.keys(STATUS_STYLES) as AppointmentStatus[]).map((s) => (
              <option key={s} value={s}>{STATUS_STYLES[s].label}</option>
            ))}
          </select>
        </div>
        <div className="flex-1 min-w-[12rem]">
          <label htmlFor="f-search" className="block text-xs text-gray-400 mb-1">Buscar</label>
          <input id="f-search" type="search" placeholder="Código, responsable o mascota" maxLength={100}
            value={filters.search} onChange={(e) => setFilter("search", e.target.value)} className={`${filterClass} w-full`} />
        </div>
      </div>

      <div className="bg-surface-800 rounded-2xl border border-surface-600 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-surface-900 border-b border-surface-600">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-400 whitespace-nowrap">Fecha y hora</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-400 whitespace-nowrap">Profesional</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-400 whitespace-nowrap">Mascota</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-400 whitespace-nowrap">Responsable</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-400 whitespace-nowrap">Estado</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-700">
            {isLoading && <tr><td colSpan={6} className="px-4 py-6 text-center text-gray-500">Cargando…</td></tr>}
            {data?.items.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-gray-500">No hay turnos con esos filtros.</td></tr>
            )}
            {data?.items.map((a) => (
              <tr key={a.id} className="hover:bg-surface-700/50">
                <td className="px-4 py-3 whitespace-nowrap">
                  <p className="text-white">{formatLongDate(a.start_at)}</p>
                  <p className="text-gray-400">{formatTime(a.start_at)} hs · {a.code}</p>
                </td>
                <td className="px-4 py-3 text-gray-300 whitespace-nowrap">{a.vet.full_name}</td>
                <td className="px-4 py-3 text-gray-300 whitespace-nowrap">{a.pet_name} ({petTypeLabel(a.pet_type)})</td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <p className="text-gray-300">{a.owner_name}</p>
                  <a href={`tel:${a.owner_phone.replace(/[^\d+]/g, "")}`} className="text-gray-500 hover:text-primary-600">
                    {a.owner_phone}
                  </a>
                </td>
                <td className="px-4 py-3"><StatusBadge status={a.status} /></td>
                <td className="px-4 py-3 text-right">
                  <Button size="sm" variant="outline" onClick={() => open(a)}>Ver</Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {data && data.pagination.pages > 1 && (
        <div className="flex items-center justify-center gap-4 mt-4 text-sm">
          <Button size="sm" variant="outline" disabled={!data.pagination.has_prev} onClick={() => setPage((p) => p - 1)}>Anterior</Button>
          <span className="text-gray-400">Página {data.pagination.page} de {data.pagination.pages}</span>
          <Button size="sm" variant="outline" disabled={!data.pagination.has_next} onClick={() => setPage((p) => p + 1)}>Siguiente</Button>
        </div>
      )}

      {/* Detail */}
      {selected && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="appt-title">
          <div className="bg-surface-800 border border-surface-600 rounded-2xl shadow-xl p-6 max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h2 id="appt-title" className="text-lg font-semibold text-white">Turno {selected.code}</h2>
                <p className="text-sm text-gray-400">
                  {formatLongDate(selected.start_at)} · {formatTime(selected.start_at)} a {formatTime(selected.end_at)} hs
                </p>
              </div>
              <button onClick={() => setSelected(null)} aria-label="Cerrar" className="text-gray-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1 text-sm text-gray-300 mb-4">
              <p><span className="text-gray-500">Estado:</span> <StatusBadge status={selected.status} /></p>
              <p><span className="text-gray-500">Profesional:</span> {selected.vet.full_name}</p>
              <p>
                <span className="text-gray-500">Mascota:</span> {selected.pet_name} · {petTypeLabel(selected.pet_type)}
                {selected.pet_breed ? ` · ${selected.pet_breed}` : ""}
                {selected.pet_age_years != null ? ` · ${selected.pet_age_years} años` : ""}
              </p>
              <p><span className="text-gray-500">Responsable:</span> {selected.owner_name}</p>
              <p className="flex flex-wrap gap-4 pt-1">
                <a href={`tel:${selected.owner_phone.replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-1 text-primary-500 hover:underline">
                  <Phone className="w-4 h-4" aria-hidden="true" /> {selected.owner_phone}
                </a>
                <a href={`mailto:${selected.owner_email}`} className="inline-flex items-center gap-1 text-primary-500 hover:underline">
                  <Mail className="w-4 h-4" aria-hidden="true" /> {selected.owner_email}
                </a>
              </p>
              {selected.reason && <p><span className="text-gray-500">Motivo:</span> {selected.reason}</p>}
              {selected.status === "cancelled" && (
                <p>
                  <span className="text-gray-500">Cancelado por:</span>{" "}
                  {selected.cancelled_by === "clinic" ? "la veterinaria" : "el cliente"}
                  {selected.cancel_reason ? ` · ${selected.cancel_reason}` : ""}
                </p>
              )}
            </div>

            <label htmlFor="admin-notes" className="block text-sm font-medium text-gray-300 mb-1">
              Notas internas (no las ve el cliente)
            </label>
            <textarea
              id="admin-notes"
              rows={3}
              maxLength={2000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 border border-surface-500 rounded-lg text-sm bg-surface-900 text-gray-200 focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
            <div className="flex flex-wrap gap-2 mt-3">
              <Button size="sm" variant="secondary" isLoading={updateMutation.isPending}
                onClick={() => updateMutation.mutate({ id: selected.id, data: { admin_notes: notes.trim() || null } })}>
                Guardar notas
              </Button>
              {selected.status === "confirmed" && hasStarted(selected) && (
                <>
                  <Button size="sm" onClick={() => updateMutation.mutate({ id: selected.id, data: { status: "completed" } })}>
                    Marcar atendido
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => updateMutation.mutate({ id: selected.id, data: { status: "no_show" } })}>
                    Marcar ausente
                  </Button>
                </>
              )}
              {selected.status === "confirmed" && (
                <Button size="sm" variant="danger" onClick={() => setCancelling(selected)}>
                  Cancelar turno
                </Button>
              )}
            </div>
          </div>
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
