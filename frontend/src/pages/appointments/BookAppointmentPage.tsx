import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { ArrowLeft, CalendarDays, ChevronLeft, ChevronRight, Clock, RefreshCw } from "lucide-react";
import { appointmentsApi } from "@/api/appointments";
import { useAppSelector } from "@/store/hooks";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import VetAvatar from "@/components/appointments/VetAvatar";
import {
  PET_TYPES,
  addDays,
  appointmentErrorMessage,
  clinicToday,
  dayLabel,
  formatLongDate,
  formatTime,
  longDayLabel,
} from "@/utils/appointments";
import { loginUrlFor } from "@/utils/redirect";
import { cn } from "@/utils/cn";
import type { BookAppointmentPayload, TimeSlot } from "@/types";

const DAYS_PER_PAGE = 7;

const fieldClass =
  "w-full px-3 py-2 border border-surface-500 rounded-lg text-sm bg-surface-800 text-gray-200 placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent";

type FormValues = Omit<BookAppointmentPayload, "vet_id" | "start_at" | "pet_age_years"> & {
  pet_age_years: string;
  accept_policy: boolean;
};

export default function BookAppointmentPage() {
  const { vetId = "" } = useParams();
  const [searchParams] = useSearchParams();
  const rescheduleId = searchParams.get("reschedule");
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isAuthenticated, user } = useAppSelector((s) => s.auth);

  const [weekStart, setWeekStart] = useState(clinicToday);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null);

  const weekEnd = addDays(weekStart, DAYS_PER_PAGE - 1);

  const { data: vet, isError: vetError } = useQuery({
    queryKey: ["appointments", "vet", vetId],
    queryFn: () => appointmentsApi.getVet(vetId).then((r) => r.data),
  });

  const availabilityKey = ["appointments", "availability", vetId, weekStart];
  const { data: availability, isLoading: loadingSlots, isFetching } = useQuery({
    queryKey: availabilityKey,
    queryFn: () => appointmentsApi.availability(vetId, weekStart, weekEnd).then((r) => r.data),
    staleTime: 30 * 1000, // slots change as other people book
  });

  const { data: rescheduling } = useQuery({
    queryKey: ["appointments", "detail", rescheduleId],
    queryFn: () => appointmentsApi.get(rescheduleId!).then((r) => r.data),
    enabled: !!rescheduleId && isAuthenticated,
  });

  const days = useMemo(() => availability?.days ?? [], [availability]);

  // Default to the first day of the week that has free slots
  useEffect(() => {
    if (!days.length) return;
    if (!selectedDay || !days.some((d) => d.date === selectedDay)) {
      setSelectedDay((days.find((d) => d.slots.length > 0) ?? days[0])!.date);
    }
  }, [days, selectedDay]);

  // Drop the chosen slot if it disappears after a refresh
  useEffect(() => {
    if (selectedSlot && !days.some((d) => d.slots.some((s) => s.start === selectedSlot.start))) {
      setSelectedSlot(null);
    }
  }, [days, selectedSlot]);

  const slotsOfDay = days.find((d) => d.date === selectedDay)?.slots ?? [];
  const canGoBack = availability ? weekStart > availability.bookable_from : false;
  const canGoForward = availability ? weekEnd < availability.bookable_until : false;

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    defaultValues: {
      owner_name: user ? `${user.first_name} ${user.last_name}` : "",
      owner_email: user?.email ?? "",
      owner_phone: user?.phone ?? "",
      pet_type: "dog",
      pet_age_years: "",
    },
  });

  const onBookingError = (err: unknown) => {
    toast.error(appointmentErrorMessage(err));
    queryClient.invalidateQueries({ queryKey: ["appointments", "availability", vetId] });
  };

  const bookMutation = useMutation({
    mutationFn: (payload: BookAppointmentPayload) => appointmentsApi.book(payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["appointments"] });
      toast.success("¡Turno reservado!");
      navigate(`/mis-turnos/${res.data.id}?nuevo=1`);
    },
    onError: onBookingError,
  });

  const rescheduleMutation = useMutation({
    mutationFn: (slot: TimeSlot) => appointmentsApi.reschedule(rescheduleId!, slot.start, vetId),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["appointments"] });
      toast.success("Turno reprogramado");
      navigate(`/mis-turnos/${res.data.id}`);
    },
    onError: onBookingError,
  });

  const onSubmit = (values: FormValues) => {
    if (!selectedSlot) return;
    // accept_policy is only a UI confirmation; it isn't sent to the API
    bookMutation.mutate({
      vet_id: vetId,
      start_at: selectedSlot.start,
      owner_name: values.owner_name,
      owner_phone: values.owner_phone,
      owner_email: values.owner_email,
      pet_name: values.pet_name,
      pet_type: values.pet_type,
      pet_age_years: values.pet_age_years === "" ? null : Number(values.pet_age_years),
      pet_breed: values.pet_breed || null,
      reason: values.reason || null,
    });
  };

  if (vetError) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <p className="text-gray-300">Este profesional no está disponible.</p>
        <Link to="/turnos" className="text-primary-500 hover:underline mt-2 inline-block">
          Ver otros profesionales
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Link to="/turnos" className="inline-flex items-center gap-1 text-sm text-gray-400 hover:text-primary-500 mb-6">
        <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Todos los profesionales
      </Link>

      {/* Professional */}
      {vet ? (
        <div className="flex items-center gap-4 mb-8">
          <VetAvatar vet={vet} className="w-16 h-16 text-xl shrink-0" />
          <div className="min-w-0">
            <h1 className="text-2xl font-bold text-white">{vet.full_name}</h1>
            <p className="text-sm text-gray-400">
              {vet.specialty ? `${vet.specialty} · ` : ""}Mat. {vet.license_number} · Turnos de {vet.slot_minutes} min
            </p>
          </div>
        </div>
      ) : (
        <div className="h-16 mb-8 rounded-xl bg-surface-800 animate-pulse" />
      )}

      {rescheduleId && rescheduling && (
        <div className="mb-6 rounded-xl border border-primary-600/40 bg-primary-600/10 p-4 text-sm text-gray-300 flex gap-3">
          <RefreshCw className="w-5 h-5 text-primary-500 shrink-0" aria-hidden="true" />
          <p>
            Estás reprogramando el turno <strong className="text-white">{rescheduling.code}</strong> de{" "}
            {rescheduling.pet_name} ({formatLongDate(rescheduling.start_at)}, {formatTime(rescheduling.start_at)} hs).
            Elegí el nuevo horario.
          </p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Calendar */}
        <section className="lg:col-span-3 bg-surface-800 border border-surface-600 rounded-xl p-4 sm:p-6" aria-labelledby="calendar-title">
          <div className="flex items-center justify-between mb-4">
            <h2 id="calendar-title" className="font-semibold text-white flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-primary-500" aria-hidden="true" /> Elegí día y horario
            </h2>
            <div className="flex gap-1">
              <button
                onClick={() => setWeekStart(addDays(weekStart, -DAYS_PER_PAGE))}
                disabled={!canGoBack}
                aria-label="Semana anterior"
                className="p-2 rounded-lg text-gray-400 hover:bg-surface-700 disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                onClick={() => setWeekStart(addDays(weekStart, DAYS_PER_PAGE))}
                disabled={!canGoForward}
                aria-label="Semana siguiente"
                className="p-2 rounded-lg text-gray-400 hover:bg-surface-700 disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Days */}
          <div className="grid grid-cols-7 gap-1 sm:gap-2" role="group" aria-label="Días">
            {loadingSlots
              ? Array.from({ length: DAYS_PER_PAGE }).map((_, i) => (
                  <div key={i} className="h-20 rounded-lg bg-surface-700 animate-pulse" />
                ))
              : days.map((d) => {
                  const label = dayLabel(d.date);
                  const free = d.slots.length;
                  const active = d.date === selectedDay;
                  return (
                    <button
                      key={d.date}
                      onClick={() => {
                        setSelectedDay(d.date);
                        setSelectedSlot(null);
                      }}
                      disabled={free === 0}
                      aria-pressed={active}
                      aria-label={`${longDayLabel(d.date)}: ${free ? `${free} turnos libres` : "sin turnos"}`}
                      className={cn(
                        "flex flex-col items-center rounded-lg border py-2 px-1 text-center transition min-w-0",
                        active
                          ? "border-primary-600 bg-primary-600 text-black"
                          : "border-surface-600 text-gray-300 hover:border-primary-600",
                        free === 0 && "opacity-40 cursor-not-allowed hover:border-surface-600"
                      )}
                    >
                      <span className="text-[11px] uppercase">{label.weekday}</span>
                      <span className="text-lg font-bold leading-tight">{label.day}</span>
                      <span className={cn("text-[10px] truncate max-w-full", active ? "text-black/70" : "text-gray-500")}>
                        {free ? (
                          <>
                            {free}
                            <span className="hidden sm:inline"> libres</span>
                          </>
                        ) : (
                          "—"
                        )}
                      </span>
                    </button>
                  );
                })}
          </div>

          {/* Slots */}
          <div className="mt-6">
            {selectedDay && (
              <p className="text-sm text-gray-400 mb-3">
                {longDayLabel(selectedDay)}
                {isFetching && !loadingSlots && <span className="ml-2 text-gray-500 normal-case">actualizando…</span>}
              </p>
            )}
            {!loadingSlots && days.every((d) => d.slots.length === 0) && (
              <p className="text-sm text-gray-400">
                No hay turnos libres esta semana.{" "}
                {canGoForward && (
                  <button className="text-primary-500 hover:underline" onClick={() => setWeekStart(addDays(weekStart, DAYS_PER_PAGE))}>
                    Ver la semana siguiente
                  </button>
                )}
              </p>
            )}
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2" role="group" aria-label="Horarios">
              {slotsOfDay.map((s) => {
                const active = selectedSlot?.start === s.start;
                return (
                  <button
                    key={s.start}
                    onClick={() => setSelectedSlot(s)}
                    aria-pressed={active}
                    className={cn(
                      "py-2 rounded-lg border text-sm font-medium transition",
                      active
                        ? "border-primary-600 bg-primary-600 text-black"
                        : "border-surface-500 text-gray-200 hover:border-primary-600"
                    )}
                  >
                    {formatTime(s.start)}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Summary + form */}
        <section className="lg:col-span-2 bg-surface-800 border border-surface-600 rounded-xl p-4 sm:p-6" aria-labelledby="booking-title">
          <h2 id="booking-title" className="font-semibold text-white mb-4">
            {rescheduleId ? "Nuevo horario" : "Tu turno"}
          </h2>

          {!selectedSlot ? (
            <p className="text-sm text-gray-400 flex items-center gap-2">
              <Clock className="w-4 h-4" aria-hidden="true" /> Seleccioná un horario para continuar.
            </p>
          ) : (
            <div className="rounded-lg bg-surface-700 p-3 mb-5 text-sm">
              <p className="text-white font-medium">{formatLongDate(selectedSlot.start)}</p>
              <p className="text-gray-300">
                {formatTime(selectedSlot.start)} a {formatTime(selectedSlot.end)} hs · {vet?.full_name}
              </p>
            </div>
          )}

          {selectedSlot && !isAuthenticated && (
            <div className="text-sm text-gray-300">
              <p className="mb-3">Para reservar necesitás iniciar sesión. Tu selección no se reserva hasta confirmar.</p>
              <Link
                to={loginUrlFor(location.pathname + location.search)}
                className="inline-flex items-center justify-center w-full px-4 py-2 rounded-lg bg-primary-600 text-black font-semibold hover:bg-primary-700 transition"
              >
                Ingresar para reservar
              </Link>
            </div>
          )}

          {selectedSlot && isAuthenticated && rescheduleId && (
            <Button
              className="w-full"
              isLoading={rescheduleMutation.isPending}
              onClick={() => rescheduleMutation.mutate(selectedSlot)}
            >
              Confirmar nuevo horario
            </Button>
          )}

          {selectedSlot && isAuthenticated && !rescheduleId && (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              <fieldset className="space-y-3">
                <legend className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1">Responsable</legend>
                <Input
                  id="owner_name"
                  label="Nombre y apellido"
                  autoComplete="name"
                  {...register("owner_name", {
                    required: "Ingresá tu nombre",
                    minLength: { value: 2, message: "Nombre demasiado corto" },
                    maxLength: { value: 200, message: "Máximo 200 caracteres" },
                  })}
                  error={errors.owner_name?.message}
                />
                <Input
                  id="owner_phone"
                  label="Teléfono"
                  type="tel"
                  autoComplete="tel"
                  {...register("owner_phone", {
                    required: "Ingresá un teléfono de contacto",
                    pattern: { value: /^[0-9+()\-\s]{6,30}$/, message: "Teléfono inválido" },
                  })}
                  error={errors.owner_phone?.message}
                />
                <Input
                  id="owner_email"
                  label="Email"
                  type="email"
                  autoComplete="email"
                  {...register("owner_email", {
                    required: "Ingresá tu email",
                    pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: "Email inválido" },
                  })}
                  error={errors.owner_email?.message}
                />
              </fieldset>

              <fieldset className="space-y-3">
                <legend className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1">Mascota</legend>
                <Input
                  id="pet_name"
                  label="Nombre"
                  {...register("pet_name", {
                    required: "Ingresá el nombre de tu mascota",
                    maxLength: { value: 100, message: "Máximo 100 caracteres" },
                  })}
                  error={errors.pet_name?.message}
                />
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="pet_type" className="block text-sm font-medium text-gray-300 mb-1">
                      Tipo
                    </label>
                    <select id="pet_type" className={fieldClass} {...register("pet_type", { required: true })}>
                      {PET_TYPES.map((p) => (
                        <option key={p.value} value={p.value}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <Input
                    id="pet_age_years"
                    label="Edad (años)"
                    type="number"
                    min={0}
                    max={50}
                    inputMode="numeric"
                    {...register("pet_age_years", {
                      min: { value: 0, message: "Edad inválida" },
                      max: { value: 50, message: "Edad inválida" },
                    })}
                    error={errors.pet_age_years?.message}
                  />
                </div>
                <Input
                  id="pet_breed"
                  label="Raza (opcional)"
                  {...register("pet_breed", { maxLength: { value: 100, message: "Máximo 100 caracteres" } })}
                  error={errors.pet_breed?.message}
                />
                <div>
                  <label htmlFor="reason" className="block text-sm font-medium text-gray-300 mb-1">
                    Motivo de la consulta (opcional)
                  </label>
                  <textarea
                    id="reason"
                    rows={3}
                    className={fieldClass}
                    {...register("reason", { maxLength: { value: 1000, message: "Máximo 1000 caracteres" } })}
                  />
                  {errors.reason && <p className="mt-1 text-sm text-red-600">{errors.reason.message}</p>}
                </div>
              </fieldset>

              <label className="flex items-start gap-2 text-sm text-gray-400">
                <input
                  type="checkbox"
                  className="mt-1 accent-primary-600"
                  {...register("accept_policy", { required: "Tenés que aceptar la política de cancelación" })}
                />
                <span>
                  Entiendo que puedo cancelar o reprogramar el turno hasta {availability?.cancel_min_hours ?? 4} horas
                  antes. Pasado ese plazo, debo comunicarme con la veterinaria.
                </span>
              </label>
              {errors.accept_policy && <p className="text-sm text-red-600">{errors.accept_policy.message}</p>}

              <Button type="submit" className="w-full" isLoading={bookMutation.isPending}>
                Confirmar turno
              </Button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
