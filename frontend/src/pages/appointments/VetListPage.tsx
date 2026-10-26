import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CalendarCheck, Clock, Lock, ShieldCheck, Stethoscope, ChevronRight } from "lucide-react";
import { loginUrlFor } from "@/utils/redirect";
import { appointmentsApi } from "@/api/appointments";
import { useAppSelector } from "@/store/hooks";
import VetAvatar from "@/components/appointments/VetAvatar";
import { WEEKDAYS } from "@/utils/appointments";
import type { Veterinarian } from "@/types";

function attendedDays(vet: Veterinarian): string {
  const days = [...new Set(vet.schedules.map((s) => s.weekday))].sort();
  if (days.length === 0) return "Sin horarios cargados";
  return days.map((d) => WEEKDAYS[d]!.slice(0, 3)).join(" · ");
}

export default function VetListPage() {
  const isAuthenticated = useAppSelector((s) => s.auth.isAuthenticated);
  // Coming from a pet's profile ("Reservar turno para Toby"): keep the pet preselected
  const [searchParams] = useSearchParams();
  const petId = searchParams.get("pet");
  const bookingPath = (vetId: string) => `/turnos/${vetId}${petId ? `?pet=${encodeURIComponent(petId)}` : ""}`;
  const { data: vets, isLoading, isError } = useQuery({
    queryKey: ["appointments", "vets"],
    queryFn: () => appointmentsApi.listVets().then((r) => r.data),
  });

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Hero */}
      <section className="rounded-2xl bg-gradient-to-br from-primary-600/20 to-surface-800 border border-surface-600 p-6 sm:p-10 mb-10">
        <div className="flex items-center gap-2 text-primary-500 font-semibold text-sm mb-3">
          <Stethoscope className="w-5 h-5" aria-hidden="true" />
          Veterinaria
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-white">Reservá un turno veterinario</h1>
        <p className="text-gray-400 mt-3 max-w-2xl">
          Elegí el profesional, mirá sus días y horarios libres y reservá en minutos. Te enviamos la
          confirmación por email y un recordatorio el día anterior.
        </p>
        <ul className="mt-6 grid gap-3 sm:grid-cols-3 text-sm text-gray-300">
          <li className="flex items-center gap-2">
            <CalendarCheck className="w-5 h-5 text-primary-500 shrink-0" aria-hidden="true" />
            Turnos de 1 hora aprox.
          </li>
          <li className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-primary-500 shrink-0" aria-hidden="true" />
            Cancelá o reprogramá online
          </li>
          <li className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-primary-500 shrink-0" aria-hidden="true" />
            Tu horario queda reservado al confirmar
          </li>
        </ul>
        {isAuthenticated ? (
          <Link
            to="/mis-turnos"
            className="inline-flex items-center gap-1 mt-6 text-sm font-medium text-primary-500 hover:underline"
          >
            Ver mis turnos <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        ) : (
          <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-surface-600 bg-surface-800 p-4 sm:flex-row sm:items-center sm:justify-between" role="note">
            <p className="flex items-start gap-2 text-sm text-gray-300">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" aria-hidden="true" />
              Para ver los horarios disponibles y reservar necesitás iniciar sesión.
            </p>
            <div className="flex shrink-0 gap-2">
              <Link
                to={loginUrlFor("/turnos")}
                className="rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-on-primary transition hover:bg-primary-700"
              >
                Ingresar
              </Link>
              <Link
                to={`/register?redirect=${encodeURIComponent("/turnos")}`}
                className="rounded-xl border border-surface-500 px-4 py-2.5 text-sm font-semibold text-gray-200 transition hover:border-primary-600 hover:text-primary-600"
              >
                Crear cuenta
              </Link>
            </div>
          </div>
        )}
      </section>

      <h2 className="text-xl font-bold text-white mb-4">Elegí un profesional</h2>

      {isLoading && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-48 rounded-xl bg-surface-800 border border-surface-600 animate-pulse" />
          ))}
        </div>
      )}

      {isError && (
        <p className="text-red-400">No pudimos cargar los profesionales. Recargá la página para intentar de nuevo.</p>
      )}

      {vets && vets.length === 0 && (
        <p className="text-gray-400">Por el momento no hay profesionales con turnos disponibles.</p>
      )}

      {vets && vets.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {vets.map((vet) => (
            <Link
              key={vet.id}
              to={isAuthenticated ? bookingPath(vet.id) : loginUrlFor(bookingPath(vet.id))}
              className="group flex flex-col bg-surface-800 border border-surface-600 rounded-xl p-5 hover:border-primary-600 transition"
            >
              <div className="flex items-center gap-4">
                <VetAvatar vet={vet} className="w-14 h-14 text-lg shrink-0" />
                <div className="min-w-0">
                  <h3 className="font-semibold text-white truncate">{vet.full_name}</h3>
                  {vet.specialty && <p className="text-sm text-primary-500">{vet.specialty}</p>}
                  <p className="text-xs text-gray-500">Mat. {vet.license_number}</p>
                </div>
              </div>
              {vet.bio && <p className="text-sm text-gray-400 mt-4 line-clamp-3">{vet.bio}</p>}
              <div className="mt-auto pt-4 flex items-center justify-between text-sm">
                <span className="text-gray-400">{attendedDays(vet)}</span>
                <span className="inline-flex items-center gap-1 font-medium text-primary-500 group-hover:underline">
                  {isAuthenticated ? (
                    <>
                      Ver turnos <ChevronRight className="w-4 h-4" aria-hidden="true" />
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4" aria-hidden="true" /> Ingresá para reservar
                    </>
                  )}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
