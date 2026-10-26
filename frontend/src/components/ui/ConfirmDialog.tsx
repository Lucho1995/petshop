import type { ReactNode } from "react";
import { motion } from "motion/react";
import Button from "@/components/ui/Button";
import { ENTER } from "@/utils/motion";

interface Props {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  isLoading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/** Confirmation for destructive or important actions. Escape cancels. */
export default function ConfirmDialog({ title, children, confirmLabel, danger, isLoading, onConfirm, onClose }: Props) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: ENTER }}
      className="fixed inset-0 z-[130] flex items-center justify-center bg-black/50 px-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
      onKeyDown={(e) => e.key === "Escape" && !isLoading && onClose()}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1, transition: ENTER }}
        className="w-full max-w-md rounded-2xl border border-surface-600 bg-surface-800 p-6 shadow-xl"
      >
        <h2 id="confirm-title" className="text-lg font-semibold text-white">{title}</h2>
        <div className="mt-2 text-sm leading-relaxed text-gray-400">{children}</div>
        <div className="mt-6 flex justify-end gap-3">
          {/* Focus the safe option first */}
          <Button variant="secondary" onClick={onClose} disabled={isLoading} autoFocus>
            Cancelar
          </Button>
          <Button variant={danger ? "danger" : "primary"} onClick={onConfirm} isLoading={isLoading}>
            {confirmLabel}
          </Button>
        </div>
      </motion.div>
    </motion.div>
  );
}
