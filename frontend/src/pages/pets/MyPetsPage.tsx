import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, PawPrint, Plus } from "lucide-react";
import { petsApi } from "@/api/pets";
import PetAvatar from "@/components/pets/PetAvatar";
import { PET_STATUS, SEX_LABELS, ageLabel } from "@/utils/pets";
import { formatLongDate, formatTime, petTypeLabel } from "@/utils/appointments";
import { cn } from "@/utils/cn";
import type { Pet } from "@/types";

function PetCard({ pet }: { pet: Pet }) {
  const age = ageLabel(pet);
  const inactive = pet.status !== "active";
  return (
    <li>
      <Link
        to={`/mis-mascotas/${pet.id}`}
        className={cn(
          "group flex h-full flex-col items-center rounded-2xl border border-surface-600 bg-surface-800 p-5 text-center transition hover:border-primary-600/60",
          inactive && "opacity-75"
        )}
      >
        <PetAvatar pet={pet} className={cn("h-24 w-24 ring-4 ring-surface-700", inactive && "grayscale")} />
        <h2 className="mt-3 text-lg font-semibold text-white group-hover:text-primary-600">{pet.name}</h2>
        <p className="text-sm text-gray-400">
          {petTypeLabel(pet.species)}
          {pet.breed && ` · ${pet.breed}`}
        </p>
        <p className="text-sm text-gray-400">
          {[age, pet.sex !== "unknown" ? SEX_LABELS[pet.sex] : null].filter(Boolean).join(" · ") || " "}
        </p>
        {inactive && (
          <span className={cn("mt-2 rounded-full px-2.5 py-0.5 text-xs font-semibold", PET_STATUS[pet.status].className)}>
            {PET_STATUS[pet.status].label}
          </span>
        )}
        {pet.next_appointment && (
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-tint-mint px-3 py-1 text-xs font-semibold text-primary-600">
            <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
            Turno {formatLongDate(pet.next_appointment.start_at)} {formatTime(pet.next_appointment.start_at)} hs
          </p>
        )}
      </Link>
    </li>
  );
}

export default function MyPetsPage() {
  const [tab, setTab] = useState<"active" | "inactive">("active");
  const { data: pets, isLoading, isError } = useQuery({
    queryKey: ["pets"],
    queryFn: () => petsApi.list().then((r) => r.data),
  });

  const active = pets?.filter((p) => p.status === "active") ?? [];
  const inactive = pets?.filter((p) => p.status !== "active") ?? [];
  const list = tab === "active" ? active : inactive;

  const addButton = (
    <Link
      to="/mis-mascotas/nueva"
      className="inline-flex items-center gap-1.5 rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-on-primary transition hover:bg-primary-700"
    >
      <Plus className="h-4 w-4" aria-hidden="true" /> Agregar mascota
    </Link>
  );

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Mis mascotas</h1>
          <p className="mt-1 text-sm text-gray-400">La ficha de cada animal a tu cargo, sus turnos y su historial en la clínica.</p>
        </div>
        {addButton}
      </div>

      {inactive.length > 0 && (
        <div className="mb-6 flex gap-1 border-b border-surface-600" role="tablist">
          {(
            [
              ["active", `Activas (${active.length})`],
              ["inactive", `Archivadas y en memoria (${inactive.length})`],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              onClick={() => setTab(value)}
              className={cn(
                "-mb-px border-b-2 px-4 py-2 text-sm font-medium transition",
                tab === value ? "border-primary-600 text-primary-600" : "border-transparent text-gray-400 hover:text-white"
              )}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {isLoading && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-60 animate-pulse rounded-2xl bg-surface-700" />)}
        </div>
      )}
      {isError && <p className="text-red-500">No pudimos cargar tus mascotas. Intentá de nuevo más tarde.</p>}

      {pets && list.length === 0 && (
        <div className="rounded-2xl border border-dashed border-surface-600 p-10 text-center">
          <PawPrint className="mx-auto h-10 w-10 text-gray-400" aria-hidden="true" />
          <p className="mt-3 font-semibold text-white">
            {tab === "active" ? "Todavía no cargaste ninguna mascota" : "No hay mascotas archivadas"}
          </p>
          {tab === "active" && (
            <>
              <p className="mx-auto mt-1 max-w-md text-sm text-gray-400">
                Con su ficha no vas a tener que cargar los datos en cada turno, y la veterinaria va a poder dejar su historial.
              </p>
              <div className="mt-5">{addButton}</div>
            </>
          )}
        </div>
      )}

      {list.length > 0 && (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((p) => <PetCard key={p.id} pet={p} />)}
        </ul>
      )}
    </div>
  );
}
