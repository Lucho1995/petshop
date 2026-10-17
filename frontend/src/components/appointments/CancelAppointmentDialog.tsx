import { useState } from "react";
import Button from "@/components/ui/Button";

interface Props {
  code: string;
  isLoading?: boolean;
  onConfirm: (reason: string) => void;
  onClose: () => void;
}

export default function CancelAppointmentDialog({ code, isLoading, onConfirm, onClose }: Props) {
  const [reason, setReason] = useState("");

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cancel-title"
      onKeyDown={(e) => e.key === "Escape" && onClose()}
    >
      <div className="bg-surface-800 border border-surface-600 rounded-xl shadow-xl p-6 max-w-md w-full">
        <h2 id="cancel-title" className="text-lg font-semibold text-white mb-2">
          Cancelar turno {code}
        </h2>
        <p className="text-sm text-gray-400 mb-4">
          El horario se libera y otra persona va a poder reservarlo. Esta acción no se puede deshacer.
        </p>
        <label htmlFor="cancel-reason" className="block text-sm font-medium text-gray-300 mb-1">
          Motivo (opcional)
        </label>
        <textarea
          id="cancel-reason"
          rows={3}
          maxLength={300}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="w-full px-3 py-2 border border-surface-500 rounded-lg text-sm bg-surface-900 text-gray-200 focus:outline-none focus:ring-2 focus:ring-primary-500"
        />
        <div className="flex gap-3 justify-end mt-5">
          <Button variant="secondary" onClick={onClose} disabled={isLoading}>
            Volver
          </Button>
          <Button variant="danger" onClick={() => onConfirm(reason.trim())} isLoading={isLoading}>
            Cancelar turno
          </Button>
        </div>
      </div>
    </div>
  );
}
