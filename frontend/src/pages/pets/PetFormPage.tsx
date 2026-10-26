import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { ArrowLeft, Camera, Trash2, X } from "lucide-react";
import { petsApi } from "@/api/pets";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import PetAvatar from "@/components/pets/PetAvatar";
import { PET_TYPES } from "@/utils/appointments";
import { MAX_PHOTO_MB, PET_STATUS, SEX_LABELS, birthDateFromAge, petErrorMessage } from "@/utils/pets";
import { cn } from "@/utils/cn";
import type { Pet, PetInput, PetSex, PetStatus, PetType } from "@/types";

const fieldClass =
  "w-full px-3 py-2 border border-surface-500 rounded-lg text-sm bg-surface-800 text-gray-200 placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent";
const labelClass = "block text-sm font-medium text-gray-300 mb-1";

interface FormState {
  name: string;
  species: PetType;
  breed: string;
  sex: PetSex;
  birthMode: "date" | "age";
  birth_date: string;
  age_years: string;
  weight_kg: string;
  color: string;
  neutered: "yes" | "no" | "unknown";
  microchip: string;
  allergies: string;
  conditions: string;
  notes: string;
  status: PetStatus;
}

const EMPTY: FormState = {
  name: "", species: "dog", breed: "", sex: "unknown", birthMode: "date", birth_date: "", age_years: "",
  weight_kg: "", color: "", neutered: "unknown", microchip: "", allergies: "", conditions: "", notes: "", status: "active",
};

function fromPet(p: Pet): FormState {
  return {
    name: p.name, species: p.species, breed: p.breed ?? "", sex: p.sex,
    birthMode: p.birth_date_estimated ? "age" : "date",
    birth_date: p.birth_date ?? "", age_years: p.birth_date_estimated && p.age ? String(p.age.years) : "",
    weight_kg: p.weight_kg ? String(Number(p.weight_kg)) : "", color: p.color ?? "",
    neutered: p.neutered == null ? "unknown" : p.neutered ? "yes" : "no",
    microchip: p.microchip ?? "", allergies: p.allergies ?? "", conditions: p.conditions ?? "", notes: p.notes ?? "",
    status: p.status,
  };
}

function toPayload(f: FormState, isNew: boolean): PetInput {
  const estimated = f.birthMode === "age";
  const birth = estimated ? (f.age_years === "" ? null : birthDateFromAge(Number(f.age_years))) : f.birth_date || null;
  return {
    name: f.name.trim(), species: f.species, breed: f.breed, sex: f.sex,
    birth_date: birth, birth_date_estimated: estimated && birth !== null,
    weight_kg: f.weight_kg === "" ? null : f.weight_kg, color: f.color,
    neutered: f.neutered === "unknown" ? null : f.neutered === "yes",
    microchip: f.microchip, allergies: f.allergies, conditions: f.conditions, notes: f.notes,
    ...(isNew ? {} : { status: f.status }),
  };
}

function Segmented<T extends string>({
  label, value, options, onChange,
}: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div>
      <span className={labelClass}>{label}</span>
      <div className="flex flex-wrap gap-1 rounded-lg border border-surface-500 p-1" role="radiogroup" aria-label={label}>
        {options.map(([v, l]) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={value === v}
            onClick={() => onChange(v)}
            className={cn(
              "flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition",
              value === v ? "bg-primary-600 text-on-primary" : "text-gray-400 hover:text-white"
            )}
          >
            {l}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function PetFormPage() {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState<FormState>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  // Photo changes are applied on "Guardar", like everything else
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }));

  const { data: pet, isLoading, isError } = useQuery({
    queryKey: ["pets", id],
    queryFn: () => petsApi.get(id!).then((r) => r.data),
    enabled: !isNew,
  });

  const [loadedId, setLoadedId] = useState<string | null>(null);
  useEffect(() => {
    if (pet && pet.id !== loadedId) {
      setForm(fromPet(pet));
      setLoadedId(pet.id);
    }
  }, [pet, loadedId]);

  useEffect(() => () => { if (photoPreview) URL.revokeObjectURL(photoPreview); }, [photoPreview]);

  const pickPhoto = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast.error("Elegí una imagen (JPG, PNG o WebP).");
    if (file.size > MAX_PHOTO_MB * 1024 * 1024) return toast.error(`La foto supera los ${MAX_PHOTO_MB} MB.`);
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
    setRemovePhoto(false);
  };

  const validate = (): boolean => {
    const e: typeof errors = {};
    if (!form.name.trim()) e.name = "Ingresá el nombre";
    if (form.birthMode === "date" && form.birth_date && form.birth_date > new Date().toISOString().slice(0, 10)) {
      e.birth_date = "La fecha no puede ser futura";
    }
    if (form.birthMode === "age" && form.age_years !== "" && !(Number(form.age_years) >= 0 && Number(form.age_years) <= 40)) {
      e.age_years = "Edad inválida";
    }
    if (form.weight_kg !== "" && !(Number(form.weight_kg) > 0 && Number(form.weight_kg) <= 500)) e.weight_kg = "Peso inválido";
    if (form.microchip && !/^[0-9A-Za-z-]{1,30}$/.test(form.microchip)) e.microchip = "Solo números, letras y guiones";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const save = useMutation({
    mutationFn: async () => {
      const payload = toPayload(form, isNew);
      let saved = (isNew ? await petsApi.create(payload) : await petsApi.update(id!, payload)).data;
      try {
        if (photoFile) saved = (await petsApi.uploadPhoto(saved.id, photoFile)).data;
        else if (removePhoto && saved.photo_url) saved = (await petsApi.removePhoto(saved.id)).data;
      } catch (err) {
        // The profile is saved; only the photo failed
        toast.error(petErrorMessage(err, "Se guardó la ficha, pero no se pudo subir la foto"));
      }
      return saved;
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ["pets"] });
      toast.success(isNew ? `¡${saved.name} ya tiene su ficha!` : "Cambios guardados");
      navigate(`/mis-mascotas/${saved.id}`, { replace: isNew });
    },
    onError: (err) => toast.error(petErrorMessage(err)),
  });

  const remove = useMutation({
    mutationFn: () => petsApi.remove(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pets"] });
      toast.success("Mascota eliminada");
      navigate("/mis-mascotas", { replace: true });
    },
    onError: (err) => {
      setConfirmDelete(false);
      toast.error(petErrorMessage(err, "No se pudo eliminar"));
    },
  });

  if (!isNew && isLoading) return <div className="mx-auto mt-8 h-96 max-w-3xl animate-pulse rounded-2xl bg-surface-700" />;
  if (!isNew && isError) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-gray-300">No encontramos esta mascota.</p>
        <Link to="/mis-mascotas" className="mt-2 inline-block text-primary-600 hover:underline">Volver a mis mascotas</Link>
      </div>
    );
  }

  const shownPhoto = photoPreview ?? (removePhoto ? null : pet?.photo_url ?? null);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        to={isNew ? "/mis-mascotas" : `/mis-mascotas/${id}`}
        className="mb-6 inline-flex items-center gap-1 text-sm text-gray-400 hover:text-primary-600"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {isNew ? "Mis mascotas" : pet?.name}
      </Link>
      <h1 className="mb-6 text-2xl font-bold text-white">{isNew ? "Agregar mascota" : `Editar a ${pet?.name}`}</h1>

      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (validate()) save.mutate();
        }}
        className="space-y-6"
      >
        {/* Photo + basics */}
        <section className="rounded-2xl border border-surface-600 bg-surface-800 p-5 sm:p-6">
          <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
            <div className="flex flex-col items-center gap-2">
              <PetAvatar pet={{ name: form.name || "tu mascota", species: form.species, photo_url: shownPhoto }} className="h-28 w-28 ring-4 ring-surface-700" />
              <input
                ref={fileInput}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                aria-label="Elegir foto"
                onChange={(e) => {
                  pickPhoto(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              <button type="button" onClick={() => fileInput.current?.click()} className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary-600 hover:underline">
                <Camera className="h-4 w-4" aria-hidden="true" /> {shownPhoto ? "Cambiar foto" : "Subir foto"}
              </button>
              {shownPhoto && (
                <button
                  type="button"
                  onClick={() => { setPhotoFile(null); setPhotoPreview(null); setRemovePhoto(true); }}
                  className="inline-flex items-center gap-1 text-xs text-gray-400 hover:text-red-500"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" /> Quitar
                </button>
              )}
            </div>

            <div className="grid w-full flex-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Input id="name" label="Nombre" maxLength={60} value={form.name} onChange={(e) => set("name", e.target.value)} error={errors.name} />
              </div>
              <div>
                <label htmlFor="species" className={labelClass}>Especie</label>
                <select id="species" className={fieldClass} value={form.species} onChange={(e) => set("species", e.target.value as PetType)}>
                  {PET_TYPES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                </select>
              </div>
              <Input id="breed" label="Raza (opcional)" maxLength={100} placeholder="Mestizo" value={form.breed} onChange={(e) => set("breed", e.target.value)} />
              <div className="sm:col-span-2">
                <Segmented label="Sexo" value={form.sex} onChange={(v) => set("sex", v)}
                  options={[["male", SEX_LABELS.male], ["female", SEX_LABELS.female], ["unknown", "No sé"]]} />
              </div>
            </div>
          </div>
        </section>

        {/* Age, weight */}
        <section className="rounded-2xl border border-surface-600 bg-surface-800 p-5 sm:p-6">
          <h2 className="mb-4 font-semibold text-white">Edad y características</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Segmented label="¿Sabés cuándo nació?" value={form.birthMode} onChange={(v) => set("birthMode", v)}
                options={[["date", "Sé la fecha"], ["age", "Sé la edad aproximada"]]} />
            </div>
            {form.birthMode === "date" ? (
              <Input id="birth_date" label="Fecha de nacimiento" type="date" max={new Date().toISOString().slice(0, 10)}
                value={form.birth_date} onChange={(e) => set("birth_date", e.target.value)} error={errors.birth_date} />
            ) : (
              <Input id="age_years" label="Edad (años)" type="number" min={0} max={40} inputMode="numeric"
                value={form.age_years} onChange={(e) => set("age_years", e.target.value)} error={errors.age_years} />
            )}
            <Input id="weight_kg" label="Peso (kg)" type="number" min={0} step="0.1" inputMode="decimal"
              value={form.weight_kg} onChange={(e) => set("weight_kg", e.target.value)} error={errors.weight_kg} />
            <Input id="color" label="Color / pelaje" maxLength={60} value={form.color} onChange={(e) => set("color", e.target.value)} />
            <Input id="microchip" label="N° de microchip (opcional)" maxLength={30} value={form.microchip}
              onChange={(e) => set("microchip", e.target.value)} error={errors.microchip} />
            <div className="sm:col-span-2">
              <Segmented label="¿Está castrado/a?" value={form.neutered} onChange={(v) => set("neutered", v)}
                options={[["yes", "Sí"], ["no", "No"], ["unknown", "No sé"]]} />
            </div>
          </div>
        </section>

        {/* Health info for the vet */}
        <section className="rounded-2xl border border-surface-600 bg-surface-800 p-5 sm:p-6">
          <h2 className="font-semibold text-white">Para la veterinaria</h2>
          <p className="mb-4 text-sm text-gray-400">
            Lo que nos cuentes acá lo ve el profesional antes del turno. Las vacunas y el historial clínico los carga la veterinaria.
          </p>
          <div className="space-y-4">
            {([
              ["allergies", "Alergias", "Ej.: alérgico al pollo, a la penicilina", 1000],
              ["conditions", "Enfermedades o condiciones", "Ej.: displasia de cadera, diabetes", 1000],
              ["notes", "Otras notas", "Carácter, miedos, medicación que toma…", 2000],
            ] as const).map(([key, label, placeholder, max]) => (
              <div key={key}>
                <label htmlFor={key} className={labelClass}>{label}</label>
                <textarea id={key} rows={2} maxLength={max} placeholder={placeholder} className={fieldClass}
                  value={form[key]} onChange={(e) => set(key, e.target.value)} />
              </div>
            ))}
          </div>
        </section>

        {!isNew && (
          <section className="rounded-2xl border border-surface-600 bg-surface-800 p-5 sm:p-6">
            <h2 className="mb-1 font-semibold text-white">Estado</h2>
            <p className="mb-4 text-sm text-gray-400">
              Si ya no está a tu cargo, archivala: su historial se conserva y deja de aparecer al reservar turnos.
            </p>
            <Segmented label="Estado de la ficha" value={form.status} onChange={(v) => set("status", v)}
              options={(Object.keys(PET_STATUS) as PetStatus[]).map((s): [PetStatus, string] => [s, PET_STATUS[s].label])} />
          </section>
        )}

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          {!isNew ? (
            <button type="button" onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 text-sm text-gray-400 hover:text-red-500">
              <Trash2 className="h-4 w-4" aria-hidden="true" /> Eliminar ficha
            </button>
          ) : <span />}
          <div className="flex gap-2">
            <Link to={isNew ? "/mis-mascotas" : `/mis-mascotas/${id}`}
              className="inline-flex items-center justify-center rounded-xl px-5 py-2.5 text-sm font-medium text-gray-400 hover:bg-surface-700">
              Cancelar
            </Link>
            <Button type="submit" isLoading={save.isPending}>{isNew ? "Guardar mascota" : "Guardar cambios"}</Button>
          </div>
        </div>
      </form>

      {confirmDelete && (
        <ConfirmDialog title={`Eliminar a ${pet?.name}`} confirmLabel="Eliminar" danger isLoading={remove.isPending}
          onClose={() => setConfirmDelete(false)} onConfirm={() => remove.mutate()}>
          Se borra la ficha y su foto. Si tuvo turnos en la clínica no se puede eliminar: archivala.
        </ConfirmDialog>
      )}
    </div>
  );
}
