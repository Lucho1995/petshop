import { useForm } from "react-hook-form";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import type { Veterinarian } from "@/types";

export interface VetFormValues {
  first_name: string;
  last_name: string;
  license_number: string;
  specialty: string | null;
  bio: string | null;
  photo_url: string | null;
  slot_minutes: number;
}

interface Props {
  initial?: Veterinarian;
  submitLabel: string;
  isLoading?: boolean;
  onSubmit: (values: VetFormValues) => void;
}

export default function VetForm({ initial, submitLabel, isLoading, onSubmit }: Props) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    defaultValues: {
      first_name: initial?.first_name ?? "",
      last_name: initial?.last_name ?? "",
      license_number: initial?.license_number ?? "",
      specialty: initial?.specialty ?? "",
      bio: initial?.bio ?? "",
      photo_url: initial?.photo_url ?? "",
      slot_minutes: String(initial?.slot_minutes ?? 60),
    },
  });

  const submit = handleSubmit((v) =>
    onSubmit({
      first_name: v.first_name.trim(),
      last_name: v.last_name.trim(),
      license_number: v.license_number.trim(),
      specialty: v.specialty.trim() || null,
      bio: v.bio.trim() || null,
      photo_url: v.photo_url.trim() || null,
      slot_minutes: Number(v.slot_minutes),
    })
  );

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input
          id="first_name"
          label="Nombre"
          {...register("first_name", { required: "Requerido", maxLength: { value: 100, message: "Máx. 100" } })}
          error={errors.first_name?.message}
        />
        <Input
          id="last_name"
          label="Apellido"
          {...register("last_name", { required: "Requerido", maxLength: { value: 100, message: "Máx. 100" } })}
          error={errors.last_name?.message}
        />
        <Input
          id="license_number"
          label="Matrícula"
          {...register("license_number", { required: "Requerido", maxLength: { value: 50, message: "Máx. 50" } })}
          error={errors.license_number?.message}
        />
        <Input
          id="specialty"
          label="Especialidad"
          {...register("specialty", { maxLength: { value: 100, message: "Máx. 100" } })}
          error={errors.specialty?.message}
        />
        <div>
          <label htmlFor="slot_minutes" className="block text-sm font-medium text-gray-300 mb-1">
            Duración del turno
          </label>
          <select
            id="slot_minutes"
            {...register("slot_minutes")}
            className="w-full px-3 py-2 border border-surface-500 rounded-lg text-sm bg-surface-800 text-gray-200 focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            {[30, 45, 60, 90, 120].map((m) => (
              <option key={m} value={m}>
                {m} minutos
              </option>
            ))}
          </select>
        </div>
        <Input
          id="photo_url"
          label="Foto (URL https, opcional)"
          type="url"
          {...register("photo_url", {
            pattern: { value: /^$|^https:\/\/\S+$/, message: "Debe ser una URL https" },
          })}
          error={errors.photo_url?.message}
        />
      </div>
      <div>
        <label htmlFor="bio" className="block text-sm font-medium text-gray-300 mb-1">
          Presentación
        </label>
        <textarea
          id="bio"
          rows={3}
          {...register("bio", { maxLength: { value: 2000, message: "Máx. 2000" } })}
          className="w-full px-3 py-2 border border-surface-500 rounded-lg text-sm bg-surface-800 text-gray-200 focus:outline-none focus:ring-2 focus:ring-primary-500"
        />
      </div>
      <Button type="submit" className="w-full" isLoading={isLoading}>
        {submitLabel}
      </Button>
    </form>
  );
}
