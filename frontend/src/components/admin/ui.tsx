/**
 * Admin UI kit. Rules: design-system/petshop/pages/admin.md
 * (Swiss/minimal, dense, status colors always paired with a text label).
 */
import { useEffect, useId, useRef, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { ArrowLeft, ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { ENTER } from "@/utils/motion";
import { cn } from "@/utils/cn";
import type { PaginatedResponse } from "@/types";
import { field } from "./styles";

// --- Layout pieces ---

export function PageHeader({
  title,
  description,
  actions,
  back,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  back?: { to: string; label: string };
}) {
  return (
    <div className="mb-6">
      {back && (
        <Link to={back.to} className="mb-3 inline-flex items-center gap-1 text-sm text-gray-400 transition hover:text-primary-600">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-white">{title}</h1>
          {description && <p className="mt-1 text-sm text-gray-400">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}

export function Panel({
  title,
  description,
  actions,
  children,
  className,
  bodyClassName,
}: {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("rounded-2xl border border-surface-600 bg-surface-800", className)}>
      {(title || actions) && (
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-surface-600 px-5 py-4">
          <div>
            {title && <h2 className="text-base font-semibold text-white">{title}</h2>}
            {description && <p className="mt-0.5 text-sm text-gray-400">{description}</p>}
          </div>
          {actions}
        </header>
      )}
      <div className={cn("p-5", bodyClassName)}>{children}</div>
    </section>
  );
}

// --- Status badge ---

export type Tone = "success" | "warning" | "danger" | "info" | "neutral" | "brand" | "violet";

const TONES: Record<Tone, string> = {
  success: "bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-300",
  warning: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  danger: "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300",
  info: "bg-blue-100 text-blue-800 dark:bg-blue-500/15 dark:text-blue-300",
  violet: "bg-violet-100 text-violet-800 dark:bg-violet-500/15 dark:text-violet-300",
  neutral: "bg-surface-700 text-gray-300",
  brand: "bg-tint-mint text-primary-600",
};

const DOTS: Record<Tone, string> = {
  success: "bg-green-500",
  warning: "bg-amber-500",
  danger: "bg-red-500",
  info: "bg-blue-500",
  violet: "bg-violet-500",
  neutral: "bg-gray-400",
  brand: "bg-primary-600",
};

/** Status label: color + dot + text (never color alone). */
export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold", TONES[tone], className)}>
      <span className={cn("h-1.5 w-1.5 rounded-full", DOTS[tone])} aria-hidden="true" />
      {children}
    </span>
  );
}

export function ActiveBadge({ active }: { active: boolean }) {
  return <Badge tone={active ? "success" : "neutral"}>{active ? "Activo" : "Inactivo"}</Badge>;
}

// --- Tables ---


export function TableSkeleton({ rows = 5, cols }: { rows?: number; cols: number }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, i) => (
        <tr key={i}>
          <td colSpan={cols} className="px-4 py-3">
            <div className="h-8 animate-pulse rounded-lg bg-surface-700" />
          </td>
        </tr>
      ))}
    </>
  );
}

export function TableEmpty({ cols, children }: { cols: number; children: ReactNode }) {
  return (
    <tr>
      <td colSpan={cols} className="px-4 py-12 text-center text-sm text-gray-400">
        {children}
      </td>
    </tr>
  );
}

// --- Empty state ---

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: React.ElementType;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-surface-600 px-6 py-12 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-700 text-gray-400">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </span>
      <p className="mt-4 font-semibold text-white">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-gray-400">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

// --- Toolbar ---

export function Toolbar({ children }: { children: ReactNode }) {
  return <div className="mb-4 flex flex-wrap items-end gap-3">{children}</div>;
}

export function SearchInput({
  value,
  onChange,
  placeholder,
  label = "Buscar",
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={cn("relative min-w-[14rem] flex-1 sm:max-w-sm", className)}>
      <label className="sr-only" htmlFor={id}>{label}</label>
      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden="true" />
      <input
        id={id}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={field}
        style={{ paddingLeft: "2.25rem" }}
      />
    </div>
  );
}


// --- Pagination ---

export function Pagination({
  pagination,
  onPage,
}: {
  pagination?: PaginatedResponse<unknown>["pagination"];
  onPage: (page: number) => void;
}) {
  if (!pagination || pagination.pages <= 1) return null;
  const btn =
    "inline-flex h-9 items-center gap-1 rounded-lg border border-surface-600 px-3 text-sm font-medium text-gray-300 transition hover:border-primary-600 hover:text-primary-600 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-surface-600 disabled:hover:text-gray-300";
  return (
    <nav className="mt-4 flex items-center justify-between gap-3 text-sm" aria-label="Paginación">
      <p className="tabular-nums text-gray-400">
        Página {pagination.page} de {pagination.pages} · {pagination.total} resultados
      </p>
      <div className="flex gap-2">
        <button className={btn} disabled={!pagination.has_prev} onClick={() => onPage(pagination.page - 1)}>
          <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Anterior
        </button>
        <button className={btn} disabled={!pagination.has_next} onClick={() => onPage(pagination.page + 1)}>
          Siguiente <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}

// --- Modal ---

export function Modal({
  title,
  description,
  onClose,
  children,
  size = "md",
}: {
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  size?: "md" | "lg";
}) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    // Move focus into the dialog for keyboard and screen reader users
    panelRef.current?.querySelector<HTMLElement>("input, select, textarea, button")?.focus();
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <motion.div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1, transition: ENTER }}
        className={cn(
          "flex max-h-[90vh] w-full flex-col overflow-hidden rounded-2xl border border-surface-600 bg-surface-800 shadow-xl",
          size === "lg" ? "max-w-2xl" : "max-w-lg"
        )}
      >
        <header className="flex items-start justify-between gap-3 border-b border-surface-600 px-6 py-4">
          <div>
            <h2 id="modal-title" className="text-lg font-semibold text-white">{title}</h2>
            {description && <p className="mt-0.5 text-sm text-gray-400">{description}</p>}
          </div>
          <button
            onClick={onClose}
            aria-label="Cerrar"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-gray-400 transition hover:bg-surface-700 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </header>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
      </motion.div>
    </div>
  );
}
