import { isAxiosError } from "axios";
import { Bird, Cat, Dog, Fish, PawPrint, Rabbit, Rat, Turtle, type LucideIcon } from "lucide-react";
import type { Pet, PetSex, PetStatus, PetType, Vaccination, VaccinationKind } from "@/types";

/** Pet categories shown in the menu and on the home page. */
export const PET_CATEGORIES = [
  { value: "dog", label: "Perros", icon: Dog },
  { value: "cat", label: "Gatos", icon: Cat },
  { value: "bird", label: "Aves", icon: Bird },
  { value: "fish", label: "Peces", icon: Fish },
  { value: "rabbit", label: "Conejos", icon: Rabbit },
  { value: "rodent", label: "Roedores", icon: Rat },
  { value: "reptile", label: "Reptiles", icon: Turtle },
];

export const SPECIES_ICONS: Record<PetType, LucideIcon> = {
  dog: Dog,
  cat: Cat,
  bird: Bird,
  fish: Fish,
  rabbit: Rabbit,
  rodent: Rat,
  reptile: Turtle,
  other: PawPrint,
};

export const SEX_LABELS: Record<PetSex, string> = { male: "Macho", female: "Hembra", unknown: "Sin especificar" };

export const PET_STATUS: Record<PetStatus, { label: string; className: string }> = {
  active: { label: "Activa", className: "bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-300" },
  archived: { label: "Archivada", className: "bg-surface-700 text-gray-300" },
  deceased: { label: "En memoria", className: "bg-violet-100 text-violet-800 dark:bg-violet-500/15 dark:text-violet-300" },
};

export const MAX_PHOTO_MB = 5;

/** "3 años", "8 meses", "1 año y 2 meses"; "aprox." when the birth date is estimated. */
export function ageLabel(pet: Pick<Pet, "age" | "birth_date_estimated">): string | null {
  if (!pet.age) return null;
  const { years, months } = pet.age;
  const y = years === 1 ? "1 año" : `${years} años`;
  const m = months === 1 ? "1 mes" : `${months} meses`;
  const text = years === 0 ? (months === 0 ? "Menos de 1 mes" : m) : months && years < 3 ? `${y} y ${m}` : y;
  return pet.birth_date_estimated ? `${text} (aprox.)` : text;
}

/** Birth date for an approximate age in years ("tiene unos 3 años"). */
export function birthDateFromAge(years: number): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() - years);
  return d.toISOString().slice(0, 10);
}

const FIELD_NAMES: Record<string, string> = {
  name: "Nombre", species: "Especie", birth_date: "Fecha de nacimiento", weight_kg: "Peso", microchip: "Microchip",
};

export function petErrorMessage(err: unknown, fallback = "No se pudo guardar"): string {
  if (!isAxiosError(err)) return fallback;
  const data = err.response?.data;
  if (err.response?.status === 422 && data?.details) {
    const key = Object.keys(data.details)[0] ?? "";
    return `Revisá el campo ${FIELD_NAMES[key] ?? key}`;
  }
  const msg: string | undefined = data?.error;
  if (msg?.includes("at most")) return "Llegaste al máximo de mascotas activas. Archivá alguna para agregar otra.";
  if (msg?.includes("archive it instead")) return "Esta mascota tiene turnos en la clínica: archivala en lugar de eliminarla.";
  if (msg?.includes("not a valid image")) return "El archivo no es una imagen válida.";
  if (msg?.includes("too large") || err.response?.status === 413) return `La foto supera los ${MAX_PHOTO_MB} MB.`;
  if (err.response?.status === 429) return "Demasiados intentos. Esperá un momento.";
  return fallback;
}

// --- Vaccines & antiparasitics ---

export const VACCINATION_KINDS: Record<VaccinationKind, string> = {
  vaccine: "Vacuna",
  deworming_internal: "Antiparasitario interno",
  deworming_external: "Antiparasitario externo",
};

export const DUE_STATUS: Record<NonNullable<Vaccination["due_status"]>, { label: string; className: string }> = {
  ok: { label: "Al día", className: "bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-300" },
  soon: { label: "Por vencer", className: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300" },
  overdue: { label: "Vencida", className: "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300" },
};

/** Suggestions only: the vet can type any product name. */
const VACCINES_BY_SPECIES: Partial<Record<PetType, string[]>> = {
  dog: ["Séxtuple", "Óctuple", "Puppy (Parvovirus + Moquillo)", "Antirrábica", "Tos de las perreras (Bordetella)", "Giardia"],
  cat: ["Triple felina", "Cuádruple felina", "Leucemia felina", "Antirrábica"],
  rabbit: ["Mixomatosis", "Enfermedad hemorrágica viral (RHD)"],
};

export function vaccineSuggestions(species: PetType, kind: VaccinationKind): string[] {
  if (kind === "deworming_internal") return ["Antiparasitario interno (comprimido)", "Antiparasitario interno (suspensión)"];
  if (kind === "deworming_external") return ["Pipeta", "Collar antiparasitario", "Comprimido antipulgas y garrapatas", "Spray"];
  return VACCINES_BY_SPECIES[species] ?? ["Antirrábica"];
}

/** "YYYY-MM-DD" + n months, for "próxima dosis" shortcuts. */
export function addMonths(isoDay: string, months: number): string {
  const [y, m, d] = isoDay.split("-").map(Number) as [number, number, number];
  const date = new Date(Date.UTC(y, m - 1 + months, d));
  return date.toISOString().slice(0, 10);
}

const dayFmt = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
/** Format a date-only "YYYY-MM-DD" without timezone shifts. */
export const formatDay = (isoDay: string) => dayFmt.format(new Date(`${isoDay}T00:00:00Z`));
