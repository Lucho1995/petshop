import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { ENTER, EXIT } from "@/utils/motion";
import { cn } from "@/utils/cn";

interface Props {
  /** Content of the trigger button */
  trigger: ReactNode;
  /** Accessible name when the trigger has no visible text */
  label?: string;
  triggerClassName?: string;
  align?: "left" | "right";
  children: ReactNode;
}

/**
 * Disclosure dropdown (button + panel of links). Closes on outside click,
 * Escape (returning focus to the trigger) and route changes.
 */
export default function Dropdown({ trigger, label, triggerClassName, align = "left", children }: Props) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const { pathname, search } = useLocation();

  useEffect(() => setOpen(false), [pathname, search]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={label}
        onClick={() => setOpen((o) => !o)}
        className={triggerClassName}
      >
        {trigger}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            id={panelId}
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1, transition: ENTER }}
            exit={{ opacity: 0, y: -6, scale: 0.98, transition: EXIT }}
            className={cn(
              "absolute top-full mt-2 min-w-56 z-[120] origin-top rounded-2xl border border-surface-600 bg-surface-800 p-2 shadow-xl shadow-black/10",
              align === "right" ? "right-0" : "left-0"
            )}
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export const dropdownItemClass =
  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-gray-300 hover:bg-surface-700 hover:text-white transition";
