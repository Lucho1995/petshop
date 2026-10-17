import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { ArrowLeft, CheckCircle2, PawPrint, Printer } from "lucide-react";
import { appointmentsApi } from "@/api/appointments";
import Button from "@/components/ui/Button";
import StatusBadge from "@/components/appointments/StatusBadge";
import CancelAppointmentDialog from "@/components/appointments/CancelAppointmentDialog";
import {
  appointmentErrorMessage,
  formatLongDate,
  formatTime,
  petTypeLabel,
} from "@/utils/appointments";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-3 gap-3 py-2 border-b border-surface-700 last:border-0">
      <dt className="text-gray-500 text-sm">{label}</dt>
      <dd className="col-span-2 text-gray-200 text-sm break-words">{children}</dd>
    </div>
  );
}

export default function AppointmentDetailPage() {
  const { id = "" } = useParams();
  const [searchParams] = useSearchParams();
  const isNew = searchParams.get("nuevo") === "1";
  const queryClient = useQueryClient();
  const [showCancel, setShowCancel] = useState(false);

  const { data: a, isLoading, isError } = useQuery({
    queryKey: ["appointments", "detail", id],
    queryFn: () => appointmentsApi.get(id).then((r) => r.data),
  });

  const cancelMutation = useMutation({
    mutationFn: (reason: string) => appointmentsApi.cancel(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["appointments"] });
      toast.success("Turno cancelado");
      setShowCancel(false);
    },
    onError: (err) => toast.error(appointmentErrorMessage(err)),
  });

  if (isLoading) {
    return <div className="max-w-2xl mx-auto px-4 py-8"><div className="h-96 rounded-xl bg-surface-800 animate-pulse" /></div>;
  }

  if (isError || !a) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <p className="text-gray-300">No encontramos este turno.</p>
        <Link to="/mis-turnos" className="text-primary-500 hover:underline mt-2 inline-block">
          Volver a mis turnos
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8">
      <Link to="/mis-turnos" className="inline-flex items-center gap-1 text-sm text-gray-400 hover:text-primary-500 mb-6 print:hidden">
        <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Mis turnos
      </Link>

      {isNew && a.status === "confirmed" && (
        <div className="mb-6 rounded-xl border border-green-500/40 bg-green-500/10 p-4 flex gap-3 print:hidden" role="status">
          <CheckCircle2 className="w-6 h-6 text-green-400 shrink-0" aria-hidden="true" />
          <div className="text-sm">
            <p className="text-white font-semibold">¡Listo! Tu turno quedó reservado.</p>
            <p className="text-gray-400">Te enviamos la confirmación a {a.owner_email}. Guardá el código del turno.</p>
          </div>
        </div>
      )}

      <article className="bg-surface-800 border border-surface-600 rounded-xl p-6 print:border-black print:text-black">
        <header className="flex flex-wrap items-start justify-between gap-3 mb-6">
          <div>
            <p className="flex items-center gap-2 text-primary-500 text-sm font-semibold">
              <PawPrint className="w-4 h-4" aria-hidden="true" /> PetShop Veterinaria · Comprobante de turno
            </p>
            <h1 className="text-3xl font-extrabold text-white tracking-wider mt-2">{a.code}</h1>
          </div>
          <StatusBadge status={a.status} />
        </header>

        <div className="rounded-lg bg-surface-700 p-4 mb-6">
          <p className="text-white text-lg font-semibold">{formatLongDate(a.start_at)}</p>
          <p className="text-gray-300">
            {formatTime(a.start_at)} a {formatTime(a.end_at)} hs · {a.vet.full_name}
            {a.vet.specialty ? ` (${a.vet.specialty})` : ""}
          </p>
        </div>

        <dl>
          <Row label="Mascota">
            {a.pet_name} · {petTypeLabel(a.pet_type)}
            {a.pet_breed ? ` · ${a.pet_breed}` : ""}
            {a.pet_age_years != null ? ` · ${a.pet_age_years} ${a.pet_age_years === 1 ? "año" : "años"}` : ""}
          </Row>
          <Row label="Responsable">{a.owner_name}</Row>
          <Row label="Teléfono">
            <a href={`tel:${a.owner_phone.replace(/[^\d+]/g, "")}`} className="hover:text-primary-500">
              {a.owner_phone}
            </a>
          </Row>
          <Row label="Email">
            <a href={`mailto:${a.owner_email}`} className="hover:text-primary-500">
              {a.owner_email}
            </a>
          </Row>
          {a.reason && <Row label="Motivo">{a.reason}</Row>}
          {a.status === "cancelled" && (
            <Row label="Cancelación">
              {a.cancelled_by === "clinic" ? "Cancelado por la veterinaria" : "Cancelado por vos"}
              {a.cancel_reason ? ` · ${a.cancel_reason}` : ""}
            </Row>
          )}
        </dl>

        {a.status === "confirmed" && (
          <p className="text-xs text-gray-500 mt-6">
            Llegá 10 minutos antes.{" "}
            {a.can_modify
              ? "Si no podés asistir, cancelá o reprogramá desde esta página."
              : "Para cambios, comunicate con la veterinaria."}
          </p>
        )}
      </article>

      <div className="flex flex-wrap gap-3 mt-6 print:hidden">
        <Button variant="outline" onClick={() => window.print()}>
          <Printer className="w-4 h-4 mr-2" aria-hidden="true" /> Imprimir comprobante
        </Button>
        {a.can_modify && (
          <>
            <Link
              to={`/turnos/${a.vet.id}?reschedule=${a.id}`}
              className="inline-flex items-center px-4 py-2 text-sm rounded-lg border border-surface-500 text-gray-300 hover:bg-surface-700"
            >
              Reprogramar
            </Link>
            <Button variant="danger" onClick={() => setShowCancel(true)}>
              Cancelar turno
            </Button>
          </>
        )}
      </div>

      {showCancel && (
        <CancelAppointmentDialog
          code={a.code}
          isLoading={cancelMutation.isPending}
          onClose={() => setShowCancel(false)}
          onConfirm={(reason) => cancelMutation.mutate(reason)}
        />
      )}
    </div>
  );
}
