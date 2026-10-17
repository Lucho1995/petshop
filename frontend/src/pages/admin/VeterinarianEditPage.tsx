import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { vetAdminApi } from "@/api/appointments";
import Button from "@/components/ui/Button";
import VetForm from "@/components/appointments/VetForm";
import {
  WEEKDAYS,
  appointmentErrorMessage,
  clinicWallTimeToISO,
  formatLongDate,
  formatTime,
} from "@/utils/appointments";
import type { ScheduleBlock } from "@/types";

const timeInput =
  "px-2 py-1.5 border border-surface-500 rounded-lg text-sm bg-surface-900 text-gray-200 focus:outline-none focus:ring-2 focus:ring-primary-500";

export default function VeterinarianEditPage() {
  const { id = "" } = useParams();
  const queryClient = useQueryClient();

  const { data: vet, isLoading } = useQuery({
    queryKey: ["admin", "veterinarians", id],
    queryFn: () => vetAdminApi.getVet(id).then((r) => r.data),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["admin", "veterinarians"] });
    queryClient.invalidateQueries({ queryKey: ["appointments"] });
  };

  // --- Profile ---
  const profileMutation = useMutation({
    mutationFn: (data: Record<string, unknown>) => vetAdminApi.updateVet(id, data),
    onSuccess: () => {
      invalidate();
      toast.success("Datos guardados");
    },
    onError: (err) => toast.error(appointmentErrorMessage(err)),
  });

  // --- Weekly schedule ---
  const [blocks, setBlocks] = useState<ScheduleBlock[]>([]);
  useEffect(() => {
    if (vet) setBlocks(vet.schedules.map(({ weekday, start_time, end_time }) => ({ weekday, start_time, end_time })));
  }, [vet]);

  const scheduleMutation = useMutation({
    mutationFn: () => vetAdminApi.replaceSchedule(id, blocks),
    onSuccess: () => {
      invalidate();
      toast.success("Horarios guardados");
    },
    onError: (err) => toast.error(appointmentErrorMessage(err)),
  });

  const updateBlock = (index: number, patch: Partial<ScheduleBlock>) =>
    setBlocks((bs) => bs.map((b, i) => (i === index ? { ...b, ...patch } : b)));

  const saveSchedule = () => {
    if (blocks.some((b) => !b.start_time || !b.end_time || b.end_time <= b.start_time)) {
      toast.error("Cada bloque debe terminar después de empezar.");
      return;
    }
    scheduleMutation.mutate();
  };

  // --- Time off ---
  const [offForm, setOffForm] = useState({ start: "", end: "", reason: "" });
  const { data: timeOff } = useQuery({
    queryKey: ["admin", "veterinarians", id, "time-off"],
    queryFn: () => vetAdminApi.listTimeOff(id).then((r) => r.data),
  });

  const addOffMutation = useMutation({
    mutationFn: () =>
      vetAdminApi.addTimeOff(id, {
        start_at: clinicWallTimeToISO(offForm.start),
        end_at: clinicWallTimeToISO(offForm.end),
        reason: offForm.reason.trim() || undefined,
      }),
    onSuccess: () => {
      invalidate();
      setOffForm({ start: "", end: "", reason: "" });
      toast.success("Ausencia registrada");
    },
    onError: (err) => toast.error(appointmentErrorMessage(err)),
  });

  const deleteOffMutation = useMutation({
    mutationFn: (timeOffId: string) => vetAdminApi.deleteTimeOff(timeOffId),
    onSuccess: () => {
      invalidate();
      toast.success("Ausencia eliminada");
    },
    onError: (err) => toast.error(appointmentErrorMessage(err)),
  });

  const submitTimeOff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!offForm.start || !offForm.end || offForm.end <= offForm.start) {
      toast.error("La fecha de fin debe ser posterior a la de inicio.");
      return;
    }
    addOffMutation.mutate();
  };

  if (isLoading || !vet) {
    return <div className="p-4 sm:p-8"><div className="h-64 rounded-xl bg-surface-800 animate-pulse" /></div>;
  }

  return (
    <div className="p-4 sm:p-8 max-w-5xl">
      <Link to="/admin/veterinarians" className="inline-flex items-center gap-1 text-sm text-gray-400 hover:text-primary-600 mb-4">
        <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Veterinarios
      </Link>
      <h1 className="text-2xl font-bold text-white mb-6">{vet.full_name}</h1>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="bg-surface-800 border border-surface-600 rounded-xl p-5" aria-labelledby="profile-title">
          <h2 id="profile-title" className="font-semibold text-white mb-4">Datos del profesional</h2>
          <VetForm
            key={vet.id}
            initial={vet}
            submitLabel="Guardar datos"
            isLoading={profileMutation.isPending}
            onSubmit={(values) => profileMutation.mutate({ ...values })}
          />
        </section>

        <section className="bg-surface-800 border border-surface-600 rounded-xl p-5" aria-labelledby="schedule-title">
          <h2 id="schedule-title" className="font-semibold text-white">Horario semanal</h2>
          <p className="text-xs text-gray-500 mb-4">
            Hora de la clínica. Los turnos se generan cada {vet.slot_minutes} minutos dentro de cada bloque. Los turnos
            ya reservados no se modifican.
          </p>
          <div className="space-y-3">
            {WEEKDAYS.map((name, weekday) => {
              const dayBlocks = blocks.map((b, i) => ({ b, i })).filter(({ b }) => b.weekday === weekday);
              return (
                <div key={name} className="flex flex-wrap items-start gap-2 border-b border-surface-700 pb-3 last:border-0">
                  <span className="w-24 text-sm text-gray-300 pt-1.5">{name}</span>
                  <div className="flex-1 space-y-2 min-w-[12rem]">
                    {dayBlocks.length === 0 && <p className="text-sm text-gray-500 pt-1.5">No atiende</p>}
                    {dayBlocks.map(({ b, i }) => (
                      <div key={i} className="flex items-center gap-2">
                        <input
                          type="time"
                          aria-label={`${name}: desde`}
                          value={b.start_time}
                          onChange={(e) => updateBlock(i, { start_time: e.target.value })}
                          className={timeInput}
                        />
                        <span className="text-gray-500 text-sm">a</span>
                        <input
                          type="time"
                          aria-label={`${name}: hasta`}
                          value={b.end_time}
                          onChange={(e) => updateBlock(i, { end_time: e.target.value })}
                          className={timeInput}
                        />
                        <button
                          onClick={() => setBlocks((bs) => bs.filter((_, j) => j !== i))}
                          aria-label={`Quitar bloque del ${name}`}
                          className="p-1.5 text-gray-400 hover:text-red-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <button
                    onClick={() => setBlocks((bs) => [...bs, { weekday, start_time: "09:00", end_time: "13:00" }])}
                    aria-label={`Agregar bloque el ${name}`}
                    className="p-1.5 text-gray-400 hover:text-primary-600"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
          <Button className="w-full mt-4" onClick={saveSchedule} isLoading={scheduleMutation.isPending}>
            Guardar horarios
          </Button>
        </section>

        <section className="bg-surface-800 border border-surface-600 rounded-xl p-5 lg:col-span-2" aria-labelledby="off-title">
          <h2 id="off-title" className="font-semibold text-white">Ausencias, vacaciones y feriados</h2>
          <p className="text-xs text-gray-500 mb-4">
            Durante estos períodos no se ofrecen turnos. Si ya hay turnos confirmados en el rango, primero hay que cancelarlos.
          </p>
          <form onSubmit={submitTimeOff} className="flex flex-wrap items-end gap-3 mb-5">
            <div>
              <label htmlFor="off-start" className="block text-sm text-gray-300 mb-1">Desde</label>
              <input id="off-start" type="datetime-local" required value={offForm.start}
                onChange={(e) => setOffForm((f) => ({ ...f, start: e.target.value }))} className={timeInput} />
            </div>
            <div>
              <label htmlFor="off-end" className="block text-sm text-gray-300 mb-1">Hasta</label>
              <input id="off-end" type="datetime-local" required value={offForm.end}
                onChange={(e) => setOffForm((f) => ({ ...f, end: e.target.value }))} className={timeInput} />
            </div>
            <div className="flex-1 min-w-[12rem]">
              <label htmlFor="off-reason" className="block text-sm text-gray-300 mb-1">Motivo</label>
              <input id="off-reason" type="text" maxLength={200} value={offForm.reason}
                onChange={(e) => setOffForm((f) => ({ ...f, reason: e.target.value }))}
                className={`${timeInput} w-full`} />
            </div>
            <Button type="submit" isLoading={addOffMutation.isPending}>
              <Plus className="w-4 h-4 mr-1" aria-hidden="true" /> Agregar
            </Button>
          </form>

          {timeOff?.length === 0 && <p className="text-sm text-gray-500">No hay ausencias programadas.</p>}
          <ul className="divide-y divide-surface-700">
            {timeOff?.map((off) => (
              <li key={off.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <span className="text-gray-300">
                  <span>{formatLongDate(off.start_at)}</span> {formatTime(off.start_at)} →{" "}
                  <span>{formatLongDate(off.end_at)}</span> {formatTime(off.end_at)}
                  {off.reason && <span className="text-gray-500"> · {off.reason}</span>}
                </span>
                <button
                  onClick={() => deleteOffMutation.mutate(off.id)}
                  aria-label="Eliminar ausencia"
                  className="p-1.5 text-gray-400 hover:text-red-400"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
