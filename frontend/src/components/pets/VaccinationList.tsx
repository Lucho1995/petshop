import { Bug, Pencil, Syringe, Trash2 } from "lucide-react";
import { DUE_STATUS, VACCINATION_KINDS, formatDay } from "@/utils/pets";
import { cn } from "@/utils/cn";
import type { Vaccination } from "@/types";

interface Props {
  items: Vaccination[];
  /** When set, records signed by this vet show edit/delete actions */
  editableBy?: string;
  onEdit?: (v: Vaccination) => void;
  onDelete?: (v: Vaccination) => void;
  emptyText?: string;
}

/** Timeline of vaccines and antiparasitics, newest first. */
export default function VaccinationList({ items, editableBy, onEdit, onDelete, emptyText = "Sin registros" }: Props) {
  if (items.length === 0) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-dashed border-surface-600 p-4">
        <Syringe className="h-6 w-6 text-gray-400" aria-hidden="true" />
        <p className="text-sm text-gray-400">{emptyText}</p>
      </div>
    );
  }

  return (
    <ul className="divide-y divide-surface-700 overflow-hidden rounded-xl border border-surface-600">
      {items.map((v) => {
        const Icon = v.kind === "vaccine" ? Syringe : Bug;
        const status = v.due_status ? DUE_STATUS[v.due_status] : null;
        const mine = editableBy && v.veterinarian_id === editableBy;
        return (
          <li key={v.id} className="flex gap-3 px-4 py-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-tint-mint text-primary-600">
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-semibold text-white">{v.name}</p>
                {v.kind !== "vaccine" && <span className="text-xs text-gray-400">{VACCINATION_KINDS[v.kind]}</span>}
              </div>
              <p className="text-sm text-gray-400">
                Aplicada el {formatDay(v.applied_on)}
                {v.vet_name && ` · ${v.vet_name}`}
                {v.vet_license && ` (Mat. ${v.vet_license})`}
                {v.batch && ` · Lote ${v.batch}`}
              </p>
              {v.notes && <p className="mt-0.5 whitespace-pre-line text-sm text-gray-300">{v.notes}</p>}
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              {v.next_due_on ? (
                <>
                  {status && <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", status.className)}>{status.label}</span>}
                  <span className="text-xs text-gray-400">Próxima: {formatDay(v.next_due_on)}</span>
                </>
              ) : (
                <span className="text-xs text-gray-500">Sin refuerzo</span>
              )}
              {mine && (
                <div className="mt-1 flex gap-1">
                  <button type="button" onClick={() => onEdit?.(v)} aria-label={`Editar ${v.name}`} title="Editar"
                    className="rounded-lg p-1.5 text-gray-400 hover:bg-surface-700 hover:text-primary-600">
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => onDelete?.(v)} aria-label={`Eliminar ${v.name}`} title="Eliminar"
                    className="rounded-lg p-1.5 text-gray-400 hover:bg-surface-700 hover:text-red-500">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
