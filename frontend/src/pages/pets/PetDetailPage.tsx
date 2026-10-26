import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, CalendarPlus, ChevronRight, ClipboardList, Pencil, ShoppingBag, Stethoscope, Syringe } from "lucide-react";
import { petsApi } from "@/api/pets";
import PetAvatar from "@/components/pets/PetAvatar";
import VaccinationList from "@/components/pets/VaccinationList";
import { PET_STATUS, SEX_LABELS, ageLabel } from "@/utils/pets";
import { STATUS_STYLES, formatLongDate, formatTime, petTypeLabel } from "@/utils/appointments";
import { cn } from "@/utils/cn";
import type { Pet } from "@/types";

const dateFmt = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

function facts(pet: Pet): [string, string][] {
  const rows: [string, string | null][] = [
    ["Especie", petTypeLabel(pet.species)],
    ["Raza", pet.breed],
    ["Sexo", pet.sex !== "unknown" ? SEX_LABELS[pet.sex] : null],
    ["Edad", ageLabel(pet)],
    ["Nacimiento", pet.birth_date && !pet.birth_date_estimated ? dateFmt.format(new Date(pet.birth_date)) : null],
    ["Peso", pet.weight_kg ? `${Number(pet.weight_kg).toLocaleString("es-AR")} kg` : null],
    ["Color", pet.color],
    ["Castrado/a", pet.neutered == null ? null : pet.neutered ? "Sí" : "No"],
    ["Microchip", pet.microchip],
  ];
  return rows.filter((r): r is [string, string] => !!r[1]);
}

export default function PetDetailPage() {
  const { id = "" } = useParams();
  const { data: pet, isLoading, isError } = useQuery({
    queryKey: ["pets", id],
    queryFn: () => petsApi.get(id).then((r) => r.data),
  });
  const { data: appointments } = useQuery({
    queryKey: ["pets", id, "appointments"],
    queryFn: () => petsApi.appointments(id).then((r) => r.data),
    enabled: !!pet,
  });

  const { data: vaccinations } = useQuery({
    queryKey: ["pets", id, "vaccinations"],
    queryFn: () => petsApi.vaccinations(id).then((r) => r.data),
    enabled: !!pet,
  });

  if (isLoading) return <div className="mx-auto mt-8 h-96 max-w-5xl animate-pulse rounded-2xl bg-surface-700" />;
  if (isError || !pet) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-gray-300">No encontramos esta mascota.</p>
        <Link to="/mis-mascotas" className="mt-2 inline-block text-primary-600 hover:underline">Volver a mis mascotas</Link>
      </div>
    );
  }

  const active = pet.status === "active";
  const health: [string, string | null, boolean][] = [
    ["Alergias", pet.allergies, true],
    ["Enfermedades o condiciones", pet.conditions, false],
    ["Notas", pet.notes, false],
  ];
  const now = Date.now();
  const upcoming = appointments?.filter((a) => a.status === "confirmed" && new Date(a.start_at).getTime() > now).reverse() ?? [];
  const past = appointments?.filter((a) => !upcoming.includes(a)) ?? [];

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <Link to="/mis-mascotas" className="mb-6 inline-flex items-center gap-1 text-sm text-gray-400 hover:text-primary-600">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Mis mascotas
      </Link>

      {/* Header */}
      <section className="flex flex-col items-center gap-5 rounded-2xl border border-surface-600 bg-surface-800 p-6 text-center sm:flex-row sm:text-left">
        <PetAvatar pet={pet} className={cn("h-28 w-28 ring-4 ring-surface-700", !active && "grayscale")} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <h1 className="text-3xl font-bold text-white">{pet.name}</h1>
            {!active && (
              <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", PET_STATUS[pet.status].className)}>
                {PET_STATUS[pet.status].label}
              </span>
            )}
          </div>
          <p className="mt-1 text-gray-400">
            {[petTypeLabel(pet.species), pet.breed, ageLabel(pet)].filter(Boolean).join(" · ")}
          </p>
          {pet.allergies && (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-red-100 px-3 py-1 text-xs font-semibold text-red-800 dark:bg-red-500/15 dark:text-red-300">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" /> Tiene alergias
            </p>
          )}
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto">
          {active && (
            <Link
              to={`/turnos?pet=${pet.id}`}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-on-primary transition hover:bg-primary-700"
            >
              <CalendarPlus className="h-4 w-4" aria-hidden="true" /> Reservar turno
            </Link>
          )}
          <Link
            to={`/mis-mascotas/${pet.id}/editar`}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-surface-500 px-4 py-2.5 text-sm font-semibold text-gray-200 transition hover:border-primary-600 hover:text-primary-600"
          >
            <Pencil className="h-4 w-4" aria-hidden="true" /> Editar ficha
          </Link>
        </div>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Appointments */}
          <section className="rounded-2xl border border-surface-600 bg-surface-800 p-5 sm:p-6" aria-labelledby="appts-title">
            <h2 id="appts-title" className="mb-4 flex items-center gap-2 font-semibold text-white">
              <Stethoscope className="h-5 w-5 text-primary-600" aria-hidden="true" /> Turnos en la clínica
            </h2>
            {appointments && appointments.length === 0 && (
              <p className="text-sm text-gray-400">
                Todavía no tuvo turnos.{" "}
                {active && <Link to={`/turnos?pet=${pet.id}`} className="font-semibold text-primary-600 hover:underline">Reservar el primero</Link>}
              </p>
            )}
            {[["Próximos", upcoming], ["Anteriores", past]].map(([title, list]) =>
              (list as typeof upcoming).length > 0 ? (
                <div key={title as string} className="mb-4 last:mb-0">
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">{title as string}</h3>
                  <ul className="divide-y divide-surface-700 overflow-hidden rounded-xl border border-surface-600">
                    {(list as typeof upcoming).map((a) => (
                      <li key={a.id}>
                        <Link to={`/mis-turnos/${a.id}`} className="group flex items-center gap-3 px-4 py-3 transition hover:bg-surface-700/60">
                          <div className="min-w-0 flex-1">
                            <p className="font-medium text-white">{formatLongDate(a.start_at)} · {formatTime(a.start_at)} hs</p>
                            <p className="truncate text-sm text-gray-400">{a.vet.full_name}{a.reason && ` · ${a.reason}`}</p>
                          </div>
                          <span className={cn("rounded-full border px-2.5 py-0.5 text-xs font-semibold", STATUS_STYLES[a.status].className)}>
                            {STATUS_STYLES[a.status].label}
                          </span>
                          <ChevronRight className="h-4 w-4 text-gray-400" aria-hidden="true" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null
            )}
          </section>

          {/* Clinical record: written by the treating vet only */}
          <section className="rounded-2xl border border-surface-600 bg-surface-800 p-5 sm:p-6" aria-labelledby="clinical-title">
            <h2 id="clinical-title" className="mb-1 flex items-center gap-2 font-semibold text-white">
              <ClipboardList className="h-5 w-5 text-primary-600" aria-hidden="true" /> Historia clínica y vacunas
            </h2>
            <p className="mb-4 text-sm text-gray-400">Las carga el veterinario que lo atiende. Si ves algo incorrecto, avisale en el próximo turno.</p>
            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-gray-500">
              <Syringe className="h-3.5 w-3.5" aria-hidden="true" /> Vacunas
            </h3>
            <VaccinationList items={vaccinations?.filter((v) => v.kind === "vaccine") ?? []} emptyText="Sin vacunas registradas" />
            <h3 className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wide text-gray-500">Antiparasitarios</h3>
            <VaccinationList items={vaccinations?.filter((v) => v.kind !== "vaccine") ?? []} emptyText="Sin antiparasitarios registrados" />
          </section>
        </div>

        <div className="space-y-6">
          <section className="rounded-2xl border border-surface-600 bg-surface-800 p-5" aria-labelledby="facts-title">
            <h2 id="facts-title" className="mb-3 font-semibold text-white">Datos</h2>
            <dl className="space-y-2 text-sm">
              {facts(pet).map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4">
                  <dt className="text-gray-400">{k}</dt>
                  <dd className="text-right font-medium text-gray-200">{v}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="rounded-2xl border border-surface-600 bg-surface-800 p-5" aria-labelledby="health-title">
            <h2 id="health-title" className="mb-3 font-semibold text-white">Para la veterinaria</h2>
            {health.every(([, v]) => !v) ? (
              <p className="text-sm text-gray-400">
                Sin datos.{" "}
                <Link to={`/mis-mascotas/${pet.id}/editar`} className="font-semibold text-primary-600 hover:underline">Agregar alergias o condiciones</Link>
              </p>
            ) : (
              <dl className="space-y-3 text-sm">
                {health.filter(([, v]) => v).map(([k, v, alert]) => (
                  <div key={k}>
                    <dt className={cn("font-medium", alert ? "text-red-600 dark:text-red-400" : "text-gray-400")}>{k}</dt>
                    <dd className="whitespace-pre-line text-gray-200">{v}</dd>
                  </div>
                ))}
              </dl>
            )}
          </section>

          <Link
            to={`/products?pet_type=${pet.species}`}
            className="flex items-center gap-3 rounded-2xl bg-tint-mint p-5 transition hover:opacity-90"
          >
            <ShoppingBag className="h-6 w-6 text-primary-600" aria-hidden="true" />
            <span className="flex-1 font-semibold text-primary-600">Productos para {pet.name}</span>
            <ChevronRight className="h-4 w-4 text-primary-600" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
