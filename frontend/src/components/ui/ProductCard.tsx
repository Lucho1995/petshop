import { Link } from "react-router-dom";
import { ArrowUpRight, PawPrint } from "lucide-react";
import { petTypeLabel } from "@/utils/appointments";
import { responsiveImage } from "@/utils/image";
import type { ProductListItem } from "@/types";

interface Props {
  product: ProductListItem;
}

const priceFormat = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0,
});

export default function ProductCard({ product }: Props) {
  const image = product.primary_image ? responsiveImage(product.primary_image) : null;

  return (
    <Link
      to={`/products/${product.id}`}
      className="group flex h-full flex-col rounded-2xl border border-surface-600 bg-surface-800 p-3 transition duration-200 hover:-translate-y-1 hover:shadow-xl hover:shadow-black/5 hover:border-primary-600/40"
    >
      <div className="relative aspect-square overflow-hidden rounded-xl bg-surface-700">
        {image ? (
          <img
            {...image}
            sizes="(min-width: 1024px) 240px, (min-width: 640px) 33vw, 50vw"
            alt={product.name}
            width={480}
            height={480}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-gray-500">
            <PawPrint className="h-12 w-12" aria-hidden="true" />
          </div>
        )}
        {product.is_featured && (
          <span className="absolute left-2 top-2 rounded-full bg-surface-800 px-2.5 py-1 text-xs font-semibold text-gray-200 shadow-sm">
            Destacado
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col px-1 pt-3">
        <div className="flex items-center gap-2 text-xs text-gray-400">
          {product.pet_type && (
            <span className="rounded-full bg-tint-mint px-2 py-0.5 font-semibold text-primary-600">
              {petTypeLabel(product.pet_type)}
            </span>
          )}
          {product.brand && <span className="truncate">{product.brand}</span>}
        </div>
        <h3 className="mt-2 line-clamp-2 font-sans text-[15px] font-semibold leading-snug text-white">
          {product.name}
        </h3>
        <div className="mt-auto flex items-center justify-between pt-3">
          <p className="text-lg font-bold tabular-nums text-white">
            {priceFormat.format(Number(product.base_price))}
          </p>
          <span
            aria-hidden="true"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-surface-600 text-gray-300 transition group-hover:border-primary-600 group-hover:bg-primary-600 group-hover:text-on-primary"
          >
            <ArrowUpRight className="h-4 w-4" />
          </span>
        </div>
      </div>
    </Link>
  );
}
