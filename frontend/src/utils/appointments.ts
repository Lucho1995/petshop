import { isAxiosError } from "axios";
import type { AppointmentStatus, PetType } from "@/types";

// Times are always shown in the clinic's time zone, not the browser's, so a
// user travelling abroad still sees the real appointment time.
export const CLINIC_TZ = "America/Argentina/Buenos_Aires";

export const PET_TYPES: { value: PetType; label: string }[] = [
  { value: "dog", label: "Perro" },
  { value: "cat", label: "Gato" },
  { value: "bird", label: "Ave" },
  { value: "fish", label: "Pez" },
  { value: "rabbit", label: "Conejo" },
  { value: "rodent", label: "Roedor" },
  { value: "reptile", label: "Reptil" },
  { value: "other", label: "Otro" },
];

export const petTypeLabel = (type: string) =>
  PET_TYPES.find((p) => p.value === type)?.label ?? type;

export const STATUS_STYLES: Record<AppointmentStatus, { label: string; className: string }> = {
  confirmed: { label: "Confirmado", className: "bg-blue-500/15 text-blue-400 border-blue-500/30" },
  completed: { label: "Atendido", className: "bg-green-500/15 text-green-400 border-green-500/30" },
  cancelled: { label: "Cancelado", className: "bg-red-500/15 text-red-400 border-red-500/30" },
  no_show: { label: "Ausente", className: "bg-yellow-500/15 text-yellow-400 border-yellow-500/30" },
};

export const WEEKDAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

const timeFmt = new Intl.DateTimeFormat("es-AR", {
  timeZone: CLINIC_TZ,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
const longDateFmt = new Intl.DateTimeFormat("es-AR", {
  timeZone: CLINIC_TZ,
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});
const isoDayFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: CLINIC_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "14:00" in clinic time */
export const formatTime = (iso: string) => timeFmt.format(new Date(iso));

/** "Lunes, 20 de octubre de 2026" in clinic time */
export const formatLongDate = (iso: string) => capitalize(longDateFmt.format(new Date(iso)));

/** Today's date in the clinic, as YYYY-MM-DD */
export const clinicToday = () => isoDayFmt.format(new Date());

// Date-only helpers. Calendar days are handled as UTC noon so formatting
// never shifts them to the previous/next day.
const asDay = (day: string) => new Date(`${day}T12:00:00Z`);

export function addDays(day: string, n: number): string {
  const d = asDay(day);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const dayLabel = (day: string) => ({
  weekday: new Intl.DateTimeFormat("es-AR", { weekday: "short", timeZone: "UTC" }).format(asDay(day)),
  day: asDay(day).getUTCDate(),
  month: new Intl.DateTimeFormat("es-AR", { month: "short", timeZone: "UTC" }).format(asDay(day)),
});

export const longDayLabel = (day: string) =>
  capitalize(new Intl.DateTimeFormat("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(asDay(day)));

/**
 * Convert a wall-clock time in the clinic ("2026-10-20T09:00", e.g. from a
 * datetime-local input) to an ISO instant with offset.
 */
export function clinicWallTimeToISO(wall: string): string {
  const [datePart, timePart = "00:00"] = wall.split("T");
  const [y, m, d] = datePart!.split("-").map(Number);
  const [hh, mm] = timePart.split(":").map(Number);
  const guess = Date.UTC(y!, m! - 1, d!, hh!, mm!);
  // Offset of the clinic zone at that moment
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CLINIC_TZ,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(new Date(guess));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUTC = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
  return new Date(guess - (asUTC - guess)).toISOString();
}

/** Translate API errors from the appointments module into user-facing Spanish. */
export function appointmentErrorMessage(err: unknown): string {
  if (!isAxiosError(err)) return "Ocurrió un error. Intentá de nuevo.";
  const status = err.response?.status;
  const msg: string = err.response?.data?.error ?? "";
  if (status === 401) return "Tenés que iniciar sesión para continuar.";
  if (status === 429) return "Demasiados intentos. Esperá unos minutos y volvé a probar.";
  if (status === 422) return "Revisá los datos del formulario.";
  if (msg.includes("already have an appointment")) return "Ya tenés otro turno en ese horario.";
  if (msg.includes("no longer available")) return "Ese horario se acaba de ocupar. Elegí otro, por favor.";
  if (msg.includes("at most")) return "Alcanzaste el máximo de turnos activos. Cancelá alguno para reservar otro.";
  if (msg.includes("in advance")) return "Ya no se puede modificar este turno: el plazo para cancelar o reprogramar venció.";
  if (msg.includes("on record")) return "Tiene turnos registrados, así que no se puede eliminar. Desactivalo para que deje de recibir reservas.";
  if (msg.includes("upcoming appointment")) return "El profesional tiene turnos futuros. Cancelalos antes de desactivarlo.";
  if (msg.includes("fall in that period")) return "Hay turnos confirmados en ese período. Cancelalos primero.";
  if (msg.includes("License number")) return "Ya existe un profesional con esa matrícula.";
  if (msg.includes("overlap")) return "Hay bloques horarios superpuestos en un mismo día.";
  if (msg.includes("hasn't started")) return "El turno todavía no ocurrió.";
  if (status === 404) return "No encontramos el turno o el profesional.";
  return "Ocurrió un error. Intentá de nuevo.";
}
