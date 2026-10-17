import type { AppointmentStatus } from "@/types";
import { STATUS_STYLES } from "@/utils/appointments";
import { cn } from "@/utils/cn";

export default function StatusBadge({ status }: { status: AppointmentStatus }) {
  const style = STATUS_STYLES[status];
  return (
    <span className={cn("inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold border", style.className)}>
      {style.label}
    </span>
  );
}
