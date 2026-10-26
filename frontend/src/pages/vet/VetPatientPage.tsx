import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import toast from "react-hot-toast";
import { AlertTriangle, ArrowLeft, Mail, Phone, Plus, Stethoscope, Syringe } from "lucide-react";
import { vetApi } from "@/api/vet";
import Button from "@/components/ui/Button";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import PetAvatar from "@/components/pets/PetAvatar";
import VaccinationList from "@/components/pets/VaccinationList";
import { STATUS_STYLES, formatLongDate, formatTime, petTypeLabel } from "@/utils/appointments";
import { SEX_LABELS, VACCINATION_KINDS, addMonths, ageLabel, vaccineSuggestions } from "@/utils/pets";
import { cn } from "@/utils/cn";
import type { PetType, Vaccination, VaccinationInput, VaccinationKind, VetAppointment } from "@/types";

const fieldClass =
  "w-full px-3 py-2 border border-surface-500 rounded-lg text-sm bg-surface-800 text-gray-200 placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent";
const labelClass = "mb-1 block text-xs font-semibold text-gray-400";
const todayIso = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());

interface FormState {
  kind: VaccinationKind;
  name: string;
  applied_on: string;
  next_due_on: string;
  batch: string;
  notes: string;
  appointment_id: string;
}

const emptyForm = (appointmentId = ""): FormState => ({
  kind: "vaccine", name: "", applied_on: todayIso(), next_due_on: "", batch: "", notes: "", appointment_id: appointmentId,
});

const API_FIELDS: Record<string, string> = {
  applied_on: "La fecha de aplicación no puede ser futura",
  next_due_on: "La próxima dosis tiene que ser posterior a la aplicación",
  name: "Ingresá el nombre",
};

function errorText(err: unknown) {
  if (isAxiosError(err) && err.response?.status === 422) {
    const key = Object.keys(err.response.data?.details ?? {})[0] ?? "";
    return API_FIELDS[key] ?? "Revisá los datos";
  }
  if (isAxiosError(err) && err.response?.status === 403) return "Solo quien la registró puede modificarla";
  return "No se pudo guardar";
}

function VaccinationForm({
  species, appointments, initial, editingId, petId, onDone,
}: {
  species: PetType;
  appointments: VetAppointment[];
  initial: FormState;
  editingId: string | null;
  petId: string;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const [f, setF] = useState<FormState>(initial);
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((s) => ({ ...s, [k]: v }));
  const suggestions = vaccineSuggestions(species, f.kind);

  const save = useMutation({
    mutationFn: () => {
      const payload: VaccinationInput = {
        kind: f.kind, name: f.name.trim(), applied_on: f.applied_on, next_due_on: f.next_due_on || null,
        batch: f.batch || null, notes: f.notes || null,
      };
      return editingId
        ? vetApi.updateVaccination(editingId, payload)
        : vetApi.addVaccination(petId, { ...payload, appointment_id: f.appointment_id || null });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["vet", "patient", petId] });
      toast.success(editingId ? "Registro actualizado" : "Registrado en la libreta");
      onDone();
    },
    onError: (err) => toast.error(errorText(err)),
  });

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); if (f.name.trim()) save.mutate(); else toast.error("Ingresá el nombre"); }}
      className="mb-4 grid gap-3 rounded-xl border border-primary-600/40 bg-primary-600/5 p-4 sm:grid-cols-2"
    >
      <div>
        <label htmlFor="v-kind" className={labelClass}>Tipo</label>
        <select id="v-kind" className={fieldClass} value={f.kind} onChange={(e) => set("kind", e.target.value as VaccinationKind)}>
          {(Object.keys(VACCINATION_KINDS) as VaccinationKind[]).map((k) => <option key={k} value={k}>{VACCINATION_KINDS[k]}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="v-name" className={labelClass}>Nombre / producto</label>
        <input id="v-name" list="v-suggestions" className={fieldClass} maxLength={100} value={f.name} onChange={(e) => set("name", e.target.value)} required />
        <datalist id="v-suggestions">{suggestions.map((s) => <option key={s} value={s} />)}</datalist>
      </div>
      <div>
        <label htmlFor="v-applied" className={labelClass}>Aplicada el</label>
        <input id="v-applied" type="date" max={todayIso()} className={fieldClass} value={f.applied_on} onChange={(e) => set("applied_on", e.target.value)} required />
      </div>
      <div>
        <label htmlFor="v-next" className={labelClass}>Próxima dosis (opcional)</label>
        <input id="v-next" type="date" min={f.applied_on} className={fieldClass} value={f.next_due_on} onChange={(e) => set("next_due_on", e.target.value)} />
        <div className="mt-1 flex flex-wrap gap-1">
          {[[1, "+1 mes"], [3, "+3 meses"], [6, "+6 meses"], [12, "+1 año"]].map(([m, l]) => (
            <button key={m} type="button" onClick={() => set("next_due_on", addMonths(f.applied_on, m as number))}
              className="rounded-md bg-surface-700 px-2 py-0.5 text-xs text-gray-300 hover:text-primary-600">
              {l}
            </button>
          ))}
        </div>
      </div>
      <div>
        <label htmlFor="v-batch" className={labelClass}>Lote (opcional)</label>
        <input id="v-batch" className={fieldClass} maxLength={50} value={f.batch} onChange={(e) => set("batch", e.target.value)} />
      </div>
      {!editingId && (
        <div>
          <label htmlFor="v-appt" className={labelClass}>Turno (opcional)</label>
          <select id="v-appt" className={fieldClass} value={f.appointment_id} onChange={(e) => set("appointment_id", e.target.value)}>
            <option value="">Sin turno asociado</option>
            {appointments.map((a) => (
              <option key={a.id} value={a.id}>{formatLongDate(a.start_at)} {formatTime(a.start_at)} hs</option>
            ))}
          </select>
        </div>
      )}
      <div className="sm:col-span-2">
        <label htmlFor="v-notes" className={labelClass}>Observaciones (opcional)</label>
        <textarea id="v-notes" rows={2} maxLength={1000} className={fieldClass} value={f.notes} onChange={(e) => set("notes", e.target.value)} />
      </div>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button type="button" variant="ghost" onClick={onDone}>Cancelar</Button>
        <Button type="submit" isLoading={save.isPending}>{editingId ? "Guardar cambios" : "Registrar"}</Button>
      </div>
    </form>
  );
}

export default function VetPatientPage() {
  const { id = "" } = useParams();
  const queryClient = useQueryClient();
  const [formFor, setFormFor] = useState<{ initial: FormState; editingId: string | null } | null>(null);
  const [deleting, setDeleting] = useState<Vaccination | null>(null);

  const { data: me } = useQuery({ queryKey: ["vet", "me"], queryFn: () => vetApi.me().then((r) => r.data) });
  const { data, isLoading, isError } = useQuery({
    queryKey: ["vet", "patient", id],
    queryFn: () => vetApi.patient(id).then((r) => r.data),
  });

  const remove = useMutation({
    mutationFn: (v: Vaccination) => vetApi.deleteVaccination(v.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["vet", "patient", id] });
      setDeleting(null);
      toast.success("Registro eliminado");
    },
    onError: (err) => { setDeleting(null); toast.error(errorText(err)); },
  });

  if (isLoading) return <div className="mx-auto mt-8 h-96 max-w-5xl animate-pulse rounded-2xl bg-surface-700" />;
  if (isError || !data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-gray-300">Este paciente no tiene turnos con vos.</p>
        <Link to="/veterinario" className="mt-2 inline-block text-primary-600 hover:underline">Volver al panel</Link>
      </div>
    );
  }

  const { pet, owner, vaccinations, appointments } = data;
  // Default the "turno" to today's (or the latest past) appointment
  const todayAppt = appointments.find((a) => new Date(a.start_at).getTime() <= Date.now());
  const vaccines = vaccinations.filter((v) => v.kind === "vaccine");
  const antiparasitics = vaccinations.filter((v) => v.kind !== "vaccine");

  const openNew = () => setFormFor({ initial: emptyForm(todayAppt?.id ?? ""), editingId: null });
  const openEdit = (v: Vaccination) => setFormFor({
    initial: { kind: v.kind, name: v.name, applied_on: v.applied_on, next_due_on: v.next_due_on ?? "", batch: v.batch ?? "", notes: v.notes ?? "", appointment_id: "" },
    editingId: v.id,
  });

  const facts: [string, string | null][] = [
    ["Especie", petTypeLabel(pet.species)], ["Raza", pet.breed], ["Sexo", pet.sex !== "unknown" ? SEX_LABELS[pet.sex] : null],
    ["Edad", ageLabel(pet)], ["Peso", pet.weight_kg ? `${Number(pet.weight_kg).toLocaleString("es-AR")} kg` : null],
    ["Castrado/a", pet.neutered == null ? null : pet.neutered ? "Castrado/a" : "Sin castrar"],
    ["Microchip", pet.microchip ? `Chip ${pet.microchip}` : null],
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <Link to="/veterinario" className="mb-6 inline-flex items-center gap-1 text-sm text-gray-400 hover:text-primary-600">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Panel veterinario
      </Link>

      <section className="flex flex-col gap-5 rounded-2xl border border-surface-600 bg-surface-800 p-6 sm:flex-row sm:items-center">
        <PetAvatar pet={pet} className="h-24 w-24 ring-4 ring-surface-700" />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold text-white">{pet.name}</h1>
          <p className="text-gray-400">{facts.filter(([, v]) => v).map(([, v]) => v).join(" · ")}</p>
          {pet.allergies && (
            <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-red-100 px-3 py-2 text-sm font-semibold text-red-800 dark:bg-red-500/15 dark:text-red-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> Alergias: {pet.allergies}
            </p>
          )}
        </div>
        <div className="text-sm text-gray-300 sm:text-right">
          <p className="font-semibold text-white">{owner.name}</p>
          {owner.phone && <a href={`tel:${owner.phone.replace(/[^\d+]/g, "")}`} className="flex items-center gap-1.5 hover:text-primary-600 sm:justify-end"><Phone className="h-3.5 w-3.5" aria-hidden="true" />{owner.phone}</a>}
          <a href={`mailto:${owner.email}`} className="flex items-center gap-1.5 hover:text-primary-600 sm:justify-end"><Mail className="h-3.5 w-3.5" aria-hidden="true" />{owner.email}</a>
        </div>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="rounded-2xl border border-surface-600 bg-surface-800 p-5 sm:p-6" aria-labelledby="vacc-title">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 id="vacc-title" className="flex items-center gap-2 font-semibold text-white">
                <Syringe className="h-5 w-5 text-primary-600" aria-hidden="true" /> Libreta sanitaria
              </h2>
              {!formFor && (
                <Button type="button" size="sm" onClick={openNew}>
                  <Plus className="mr-1 h-4 w-4" aria-hidden="true" /> Registrar
                </Button>
              )}
            </div>
            {formFor && (
              <VaccinationForm key={formFor.editingId ?? "new"} species={pet.species} appointments={appointments}
                initial={formFor.initial} editingId={formFor.editingId} petId={pet.id} onDone={() => setFormFor(null)} />
            )}
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">Vacunas</h3>
            <VaccinationList items={vaccines} editableBy={me?.id} onEdit={openEdit} onDelete={setDeleting} emptyText="Sin vacunas registradas" />
            <h3 className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wide text-gray-500">Antiparasitarios</h3>
            <VaccinationList items={antiparasitics} editableBy={me?.id} onEdit={openEdit} onDelete={setDeleting} emptyText="Sin antiparasitarios registrados" />
          </section>
        </div>

        <div className="space-y-6">
          <section className="rounded-2xl border border-surface-600 bg-surface-800 p-5" aria-labelledby="owner-notes">
            <h2 id="owner-notes" className="mb-3 font-semibold text-white">Lo que contó el dueño</h2>
            {!pet.conditions && !pet.notes && !pet.allergies ? (
              <p className="text-sm text-gray-400">Sin datos.</p>
            ) : (
              <dl className="space-y-3 text-sm">
                {([["Alergias", pet.allergies], ["Enfermedades o condiciones", pet.conditions], ["Notas", pet.notes]] as const)
                  .filter(([, v]) => v)
                  .map(([k, v]) => (
                    <div key={k}>
                      <dt className="font-medium text-gray-400">{k}</dt>
                      <dd className="whitespace-pre-line text-gray-200">{v}</dd>
                    </div>
                  ))}
              </dl>
            )}
          </section>

          <section className="rounded-2xl border border-surface-600 bg-surface-800 p-5" aria-labelledby="appts-title">
            <h2 id="appts-title" className="mb-3 flex items-center gap-2 font-semibold text-white">
              <Stethoscope className="h-5 w-5 text-primary-600" aria-hidden="true" /> Turnos con vos
            </h2>
            <ul className="space-y-2 text-sm">
              {appointments.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-2">
                  <span className="text-gray-300">{formatLongDate(a.start_at)} · {formatTime(a.start_at)}</span>
                  <span className={cn("rounded-full border px-2 py-0.5 text-[11px] font-semibold", STATUS_STYLES[a.status].className)}>
                    {STATUS_STYLES[a.status].label}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      {deleting && (
        <ConfirmDialog title="Eliminar registro" confirmLabel="Eliminar" danger isLoading={remove.isPending}
          onClose={() => setDeleting(null)} onConfirm={() => remove.mutate(deleting)}>
          Se borra «{deleting.name}» de la libreta de {pet.name}. El dueño deja de verlo.
        </ConfirmDialog>
      )}
    </div>
  );
}
