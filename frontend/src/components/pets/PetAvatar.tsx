import { useState } from "react";
import { SPECIES_ICONS } from "@/utils/pets";
import { cn } from "@/utils/cn";
import type { Pet } from "@/types";

/** Round pet photo, falling back to the species icon. */
export default function PetAvatar({
  pet,
  className,
}: {
  pet: Pick<Pet, "name" | "species" | "photo_url">;
  className?: string;
}) {
  const [broken, setBroken] = useState(false);
  const Icon = SPECIES_ICONS[pet.species] ?? SPECIES_ICONS.other;

  return (
    <div className={cn("relative shrink-0 overflow-hidden rounded-full bg-tint-mint", className)}>
      {pet.photo_url && !broken ? (
        <img
          src={pet.photo_url}
          alt={`Foto de ${pet.name}`}
          className="h-full w-full object-cover"
          loading="lazy"
          onError={() => setBroken(true)}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-primary-600" aria-hidden="true">
          <Icon className="h-1/2 w-1/2" />
        </div>
      )}
    </div>
  );
}
