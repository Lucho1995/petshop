import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { AlertTriangle, CalendarDays, Check, ChevronRight, FilePlus2, Stethoscope, UserX } from "lucide-react";
import { vetApi } from "@/api/vet";
import PetAvatar from "@/components/pets/PetAvatar";
import { STATUS_STYLES, appointmentErrorMessage, formatLongDate, formatTime, petTypeLabel } from "@/utils/appointments";
import { ageLabel } from "@/utils/pets";
import { cn } from "@/utils/cn";
import type { VetAppointment } from "@/types";

const dayKey = (iso: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date(iso));

function AppointmentRow({ a }: { a: VetAppointment }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const started = new Date(a.start_at).getTime() <= Date.now();
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["vet"] });

  const close = useMutation({
    mutationFn: (status: "completed" | "no_show") => vetApi.closeAppointment(a.id, status),
    onSuccess: (_, status) => { refresh(); toast.success(status === "completed" ? "Turno marcado como atendido" : "Marcado como ausente"); },
    onError: (err) => toast.error(appointmentErrorMessage(err)),
  });
  const createProfile = useMutation({
    mutationFn: () => vetApi.createProfile(a.id),
    onSuccess: (res) => { refresh(); navigate(`/veterinario/pacientes/${res.data.id}`); },
    onError: () => toast.error("No se pudo crear la ficha"),
  });

  const pet = a.pet;
  return (
    <li className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:px-5">
      <div className="w-20 shrink-0">
        <p className="text-lg font-bold tabular-nums text-white">{formatTime(a.start_at)}</p>
        <span className={cn("inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold", STATUS_STYLES[a.status].className)}>
          {STATUS_STYLES[a.status].label}
        </span>
      </div>
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <PetAvatar pet={pet ?? { name: a.pet_name, species: a.pet_type, photo_url: null }} className="h-12 w-12" />
        <div className="min-w-0">
          <p className="font-semibold text-white">
            {pet?.name ?? a.pet_name}{" "}
            <span className="font-normal text-gray-400">
              · {petTypeLabel(pet?.species ?? a.pet_type)}
              {(pet?.breed ?? a.pet_breed) && ` · ${pet?.breed ?? a.pet_breed}`}
              {pet ? ageLabel(pet) && ` · ${ageLabel(pet)}` : a.pet_age_years != null && ` · ${a.pet_age_years} años`}
            </span>
          </p>
          <p className="truncate text-sm text-gray-400">
            {a.owner_name} · {a.owner_phone}
            {a.reason && ` · ${a.reason}`}
          </p>
          {pet?.allergies && (
            <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-red-600 dark:text-red-400">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" /> Alergias: {pet.allergies}
            </p>
          )}
        </div>
      </div>
      <div className="flex flex-wrap gap-2 sm:justify-end">
        {a.status === "confirmed" && started && (
          <>
            <button type="button" onClick={() => close.mutate("completed")} disabled={close.isPending}
              className="inline-flex items-center gap-1 rounded-lg border border-surface-500 px-3 py-1.5 text-sm font-medium text-gray-200 hover:border-green-500 hover:text-green-500">
              <Check className="h-4 w-4" aria-hidden="true" /> Atendido
            </button>
            <button type="button" onClick={() => close.mutate("no_show")} disabled={close.isPending}
              className="inline-flex items-center gap-1 rounded-lg border border-surface-500 px-3 py-1.5 text-sm font-medium text-gray-400 hover:border-amber-500 hover:text-amber-500">
              <UserX className="h-4 w-4" aria-hidden="true" /> Ausente
            </button>
          </>
        )}
        {pet ? (
          <Link to={`/veterinario/pacientes/${pet.id}`}
            className="inline-flex items-center gap-1 rounded-lg bg-primary-600 px-3 py-1.5 text-sm font-semibold text-on-primary hover:bg-primary-700">
            Ficha <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        ) : (
          <button type="button" onClick={() => createProfile.mutate()} disabled={createProfile.isPending}
            title="El cliente cargó los datos a mano: creá la ficha para registrar vacunas"
            className="inline-flex items-center gap-1 rounded-lg border border-primary-600 px-3 py-1.5 text-sm font-semibold text-primary-600 hover:bg-primary-600/10">
            <FilePlus2 className="h-4 w-4" aria-hidden="true" /> Crear ficha
          </button>
        )}
      </div>
    </li>
  );
}

export default function VetPanelPage() {
  const [tab, setTab] = useState<"upcoming" | "past" | "patients">("upcoming");
  const { data: me, isError: noProfile } = useQuery({ queryKey: ["vet", "me"], queryFn: () => vetApi.me().then((r) => r.data), retry: false });
  const { data: agenda, isLoading } = useQuery({
    queryKey: ["vet", "agenda", tab],
    queryFn: () => vetApi.agenda(tab === "past" ? "past" : "upcoming").then((r) => r.data),
    enabled: tab !== "patients" && !noProfile,
  });
  const { data: patients } = useQuery({
    queryKey: ["vet", "patients"],
    queryFn: () => vetApi.patients().then((r) => r.data),
    enabled: tab === "patients" && !noProfile,
  });

  if (noProfile) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <Stethoscope className="mx-auto h-10 w-10 text-gray-400" aria-hidden="true" />
        <p className="mt-3 text-gray-300">Tu usuario no está vinculado a un profesional activo. Pedile acceso al administrador de la clínica.</p>
      </div>
    );
  }

  // Group by day
  const groups = new Map<string, VetAppointment[]>();
  agenda?.items.forEach((a) => {
    const k = dayKey(a.start_at);
    groups.set(k, [...(groups.get(k) ?? []), a]);
  });
  const today = dayKey(new Date().toISOString());

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <p className="flex items-center gap-2 text-sm font-semibold text-primary-600">
          <Stethoscope className="h-4 w-4" aria-hidden="true" /> Panel veterinario
        </p>
        <h1 className="mt-1 text-2xl font-bold text-white">{me ? `Hola, ${me.full_name}` : " "}</h1>
        {me && <p className="text-sm text-gray-400">Mat. {me.license_number}{me.specialty && ` · ${me.specialty}`}</p>}
      </div>

      <div className="mb-6 flex gap-1 border-b border-surface-600" role="tablist">
        {([["upcoming", "Hoy y próximos"], ["past", "Anteriores"], ["patients", "Mis pacientes"]] as const).map(([v, l]) => (
          <button key={v} type="button" role="tab" aria-selected={tab === v} onClick={() => setTab(v)}
            className={cn("-mb-px border-b-2 px-4 py-2 text-sm font-medium transition",
              tab === v ? "border-primary-600 text-primary-600" : "border-transparent text-gray-400 hover:text-white")}>
            {l}
          </button>
        ))}
      </div>

      {tab !== "patients" && (
        <>
          {isLoading && <div className="h-40 animate-pulse rounded-2xl bg-surface-700" />}
          {agenda && agenda.items.length === 0 && (
            <div className="rounded-2xl border border-dashed border-surface-600 p-10 text-center">
              <CalendarDays className="mx-auto h-10 w-10 text-gray-400" aria-hidden="true" />
              <p className="mt-3 text-gray-300">{tab === "upcoming" ? "No tenés turnos próximos." : "Todavía no hay turnos anteriores."}</p>
            </div>
          )}
          <div className="space-y-6">
            {[...groups.entries()].map(([day, list]) => (
              <section key={day} aria-label={formatLongDate(list[0]!.start_at)}>
                <h2 className={cn("mb-2 text-sm font-semibold", day === today ? "text-primary-600" : "text-gray-400")}>
                  {day === today ? "Hoy · " : ""}{formatLongDate(list[0]!.start_at)}
                </h2>
                <ul className="divide-y divide-surface-700 overflow-hidden rounded-2xl border border-surface-600 bg-surface-800">
                  {list.map((a) => <AppointmentRow key={a.id} a={a} />)}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}

      {tab === "patients" && patients && (
        patients.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-surface-600 p-10 text-center text-gray-300">
            Todavía no tenés pacientes con ficha. Aparecen cuando reservan un turno con vos eligiendo su mascota.
          </p>
        ) : (
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {patients.map((p) => (
              <li key={p.id}>
                <Link to={`/veterinario/pacientes/${p.id}`}
                  className="flex flex-col items-center rounded-2xl border border-surface-600 bg-surface-800 p-4 text-center transition hover:border-primary-600/60">
                  <PetAvatar pet={p} className="h-16 w-16" />
                  <p className="mt-2 font-semibold text-white">{p.name}</p>
                  <p className="text-xs text-gray-400">{[petTypeLabel(p.species), p.breed].filter(Boolean).join(" · ")}</p>
                </Link>
              </li>
            ))}
          </ul>
        )
      )}
    </div>
  );
}
