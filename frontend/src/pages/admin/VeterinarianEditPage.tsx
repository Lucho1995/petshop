import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { ArrowLeft, CalendarClock, KeyRound, Plus, Power, Trash2 } from "lucide-react";
import { isAxiosError } from "axios";
import { vetAdminApi } from "@/api/appointments";
import Button from "@/components/ui/Button";
import VetForm from "@/components/appointments/VetForm";
import VetAvatar from "@/components/appointments/VetAvatar";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { cn } from "@/utils/cn";
import {
  WEEKDAYS,
  appointmentErrorMessage,
  clinicWallTimeToISO,
  formatLongDate,
  formatTime,
} from "@/utils/appointments";
import type { ScheduleBlock, Veterinarian } from "@/types";

const timeInput =
  "px-2 py-1.5 border border-surface-500 rounded-lg text-sm bg-surface-900 text-gray-200 focus:outline-none focus:ring-2 focus:ring-primary-500";

/** Login for the vet panel: lets the professional record vaccines for their patients. */
function VetAccessPanel({ vet }: { vet: Veterinarian }) {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const done = () => queryClient.invalidateQueries({ queryKey: ["admin", "veterinarians"] });

  const grant = useMutation({
    mutationFn: () => vetAdminApi.grantAccess(vet.id, email.trim(), password || undefined),
    onSuccess: () => { done(); setEmail(""); setPassword(""); toast.success("Acceso creado"); },
    onError: (err) => {
      const msg: string = (isAxiosError(err) && err.response?.data?.error) || "";
      const status = isAxiosError(err) ? err.response?.status : undefined;
      toast.error(
        msg.includes("Password is required") ? "Ese email no tiene cuenta: definí una contraseña inicial"
          : msg.includes("admin or seller") ? "Ese email es de un administrador o vendedor"
          : status === 409 ? "Ese usuario ya está vinculado a otro profesional"
          : status === 422 ? "Revisá el email y que la contraseña tenga al menos 10 caracteres"
          : "No se pudo crear el acceso"
      );
    },
  });
  const revoke = useMutation({
    mutationFn: () => vetAdminApi.revokeAccess(vet.id),
    onSuccess: () => { done(); setConfirmRevoke(false); toast.success("Acceso quitado"); },
    onError: () => { setConfirmRevoke(false); toast.error("No se pudo quitar el acceso"); },
  });

  return (
    <section className="bg-surface-800 border border-surface-600 rounded-2xl p-5 lg:col-span-2" aria-labelledby="access-title">
      <h2 id="access-title" className="flex items-center gap-2 font-semibold text-white">
        <KeyRound className="w-5 h-5 text-primary-500" aria-hidden="true" /> Acceso al panel veterinario
      </h2>
      <p className="mt-1 mb-4 text-sm text-gray-400">
        Con un usuario, el profesional ve su agenda y registra vacunas y antiparasitarios de sus pacientes.
      </p>
      {vet.access_email ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface-700 px-4 py-3">
          <p className="text-sm text-gray-200">Ingresa con <strong className="text-white">{vet.access_email}</strong></p>
          <Button type="button" variant="outline" size="sm" onClick={() => setConfirmRevoke(true)}>Quitar acceso</Button>
        </div>
      ) : (
        <form
          className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
          onSubmit={(e) => { e.preventDefault(); if (email.trim()) grant.mutate(); }}
        >
          <div>
            <label htmlFor="acc-email" className="mb-1 block text-xs font-semibold text-gray-400">Email de ingreso</label>
            <input id="acc-email" type="email" required autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 border border-surface-500 rounded-lg text-sm bg-surface-900 text-gray-200 focus:outline-none focus:ring-2 focus:ring-primary-500" />
          </div>
          <div>
            <label htmlFor="acc-pass" className="mb-1 block text-xs font-semibold text-gray-400">Contraseña inicial (si no tiene cuenta)</label>
            <input id="acc-pass" type="password" minLength={10} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 border border-surface-500 rounded-lg text-sm bg-surface-900 text-gray-200 focus:outline-none focus:ring-2 focus:ring-primary-500" />
          </div>
          <Button type="submit" isLoading={grant.isPending}>Dar acceso</Button>
        </form>
      )}
      {confirmRevoke && (
        <ConfirmDialog title="Quitar acceso" confirmLabel="Quitar" danger isLoading={revoke.isPending}
          onClose={() => setConfirmRevoke(false)} onConfirm={() => revoke.mutate()}>
          {vet.full_name} deja de poder entrar al panel en el acto. Sus registros de vacunas se conservan.
        </ConfirmDialog>
      )}
    </section>
  );
}

export default function VeterinarianEditPage() {
  const { id = "" } = useParams();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [confirm, setConfirm] = useState<"delete" | "deactivate" | null>(null);

  const { data: vet, isLoading } = useQuery({
    queryKey: ["admin", "veterinarians", id],
    queryFn: () => vetAdminApi.getVet(id).then((r) => r.data),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["admin", "veterinarians"] });
    queryClient.invalidateQueries({ queryKey: ["appointments"] });
  };

  // --- Status & deletion ---
  const toggleMutation = useMutation({
    mutationFn: () => vetAdminApi.setVetActive(id, !vet!.is_active),
    onSuccess: (res) => {
      invalidate();
      setConfirm(null);
      toast.success(res.data.is_active ? "Profesional activado" : "Profesional desactivado");
    },
    onError: (err) => {
      setConfirm(null);
      toast.error(appointmentErrorMessage(err));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => vetAdminApi.deleteVet(id),
    onSuccess: () => {
      invalidate();
      toast.success("Profesional eliminado");
      navigate("/admin/veterinarians", { replace: true });
    },
    onError: (err) => {
      setConfirm(null);
      toast.error(appointmentErrorMessage(err));
    },
  });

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
    return <div className="h-64 rounded-2xl bg-surface-800 animate-pulse" />;
  }

  return (
    <div className="max-w-5xl">
      <Link to="/admin/veterinarians" className="inline-flex items-center gap-1 text-sm text-gray-400 hover:text-primary-600 mb-4">
        <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Veterinarios
      </Link>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <VetAvatar vet={vet} className="h-14 w-14 shrink-0 text-lg" />
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-white">{vet.full_name}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-gray-400">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold",
                  vet.is_active ? "bg-tint-mint text-primary-600" : "bg-surface-700 text-gray-400"
                )}
              >
                {vet.is_active ? "Activo" : "Inactivo"}
              </span>
              <span>Mat. {vet.license_number}</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <CalendarClock className="h-4 w-4" aria-hidden="true" />
                {vet.upcoming_appointments ?? 0} turnos próximos · {vet.total_appointments ?? 0} en total
              </span>
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Link
            to={`/admin/appointments?vet_id=${vet.id}`}
            className="inline-flex items-center rounded-xl border border-surface-500 px-4 py-2.5 text-sm font-medium text-gray-200 transition hover:border-primary-600 hover:text-primary-600"
          >
            Ver agenda
          </Link>
          <Button
            variant={vet.is_active ? "outline" : "primary"}
            isLoading={toggleMutation.isPending}
            onClick={() => (vet.is_active ? setConfirm("deactivate") : toggleMutation.mutate())}
          >
            <Power className="mr-2 h-4 w-4" aria-hidden="true" />
            {vet.is_active ? "Desactivar" : "Activar"}
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="bg-surface-800 border border-surface-600 rounded-2xl p-5" aria-labelledby="profile-title">
          <h2 id="profile-title" className="font-semibold text-white mb-4">Datos del profesional</h2>
          <VetForm
            key={vet.id}
            initial={vet}
            submitLabel="Guardar datos"
            isLoading={profileMutation.isPending}
            onSubmit={(values) => profileMutation.mutate({ ...values })}
          />
        </section>

        <section className="bg-surface-800 border border-surface-600 rounded-2xl p-5" aria-labelledby="schedule-title">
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
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-gray-400 hover:bg-surface-700 hover:text-red-500"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <button
                    onClick={() => setBlocks((bs) => [...bs, { weekday, start_time: "09:00", end_time: "13:00" }])}
                    aria-label={`Agregar bloque el ${name}`}
                    className="ml-2 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-surface-600 text-gray-400 hover:border-primary-600 hover:text-primary-600"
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

        <section className="bg-surface-800 border border-surface-600 rounded-2xl p-5 lg:col-span-2" aria-labelledby="off-title">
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
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-gray-400 transition hover:bg-surface-700 hover:text-red-400"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        </section>
        <VetAccessPanel vet={vet} />

        <section className="rounded-2xl border border-red-500/30 p-5 lg:col-span-2" aria-labelledby="danger-title">
          <h2 id="danger-title" className="font-semibold text-red-500">Eliminar profesional</h2>
          {(vet.total_appointments ?? 0) > 0 ? (
            <p className="mt-1 text-sm text-gray-400">
              Tiene {vet.total_appointments} turno(s) registrados, por eso no se puede eliminar: el historial de
              atención se conserva. Si ya no atiende, desactivalo y deja de recibir reservas.
            </p>
          ) : (
            <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-gray-400">
                Borra el profesional, sus horarios y sus ausencias. No se puede deshacer.
              </p>
              <Button variant="danger" onClick={() => setConfirm("delete")}>
                <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" /> Eliminar
              </Button>
            </div>
          )}
        </section>
      </div>

      {confirm === "deactivate" && (
        <ConfirmDialog
          title={`Desactivar a ${vet.full_name}`}
          confirmLabel="Desactivar"
          isLoading={toggleMutation.isPending}
          onClose={() => setConfirm(null)}
          onConfirm={() => toggleMutation.mutate()}
        >
          Deja de aparecer en el sitio y no recibe nuevas reservas. Podés volver a activarlo cuando quieras.
        </ConfirmDialog>
      )}
      {confirm === "delete" && (
        <ConfirmDialog
          title={`Eliminar a ${vet.full_name}`}
          confirmLabel="Eliminar definitivamente"
          danger
          isLoading={deleteMutation.isPending}
          onClose={() => setConfirm(null)}
          onConfirm={() => deleteMutation.mutate()}
        >
          Se borran el profesional, sus horarios y sus ausencias. Esta acción no se puede deshacer.
        </ConfirmDialog>
      )}
    </div>
  );
}
