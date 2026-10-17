import type { Veterinarian } from "@/types";
import { cn } from "@/utils/cn";

interface Props {
  vet: Pick<Veterinarian, "first_name" | "last_name" | "photo_url">;
  className?: string;
}

export default function VetAvatar({ vet, className }: Props) {
  if (vet.photo_url) {
    return (
      <img
        src={vet.photo_url}
        alt={`${vet.first_name} ${vet.last_name}`}
        className={cn("rounded-full object-cover", className)}
        loading="lazy"
      />
    );
  }
  return (
    <div
      aria-hidden="true"
      className={cn(
        "rounded-full bg-primary-600/20 text-primary-500 font-bold flex items-center justify-center",
        className
      )}
    >
      {vet.first_name.charAt(0)}
      {vet.last_name.charAt(0)}
    </div>
  );
}
