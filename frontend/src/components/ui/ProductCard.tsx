import { Link } from "react-router-dom";
import { ShoppingCart } from "lucide-react";
import type { ProductListItem } from "@/types";

interface Props {
  product: ProductListItem;
}

export default function ProductCard({ product }: Props) {
  return (
    <Link
      to={`/products/${product.id}`}
      className="group bg-surface-800 rounded-xl border border-surface-600 overflow-hidden hover:shadow-lg hover:shadow-primary-600/10 hover:border-primary-600/30 transition-all"
    >
      <div className="aspect-square bg-surface-700 relative overflow-hidden">
        {product.primary_image ? (
          <img
            src={product.primary_image}
            alt={product.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-600">
            <ShoppingCart className="w-12 h-12" />
          </div>
        )}
        {product.is_featured && (
          <span className="absolute top-2 left-2 bg-primary-600 text-black text-xs font-semibold px-2 py-1 rounded">
            Destacado
          </span>
        )}
      </div>
      <div className="p-4">
        {product.pet_type && (
          <span className="text-xs text-primary-600 font-medium uppercase tracking-wider">
            {product.pet_type}
          </span>
        )}
        <h3 className="text-sm font-medium text-gray-200 mt-1 line-clamp-2">
          {product.name}
        </h3>
        {product.brand && (
          <p className="text-xs text-gray-500 mt-1">{product.brand}</p>
        )}
        <p className="text-lg font-bold text-primary-600 mt-2">
          ${Number(product.base_price).toLocaleString("es-AR")}
        </p>
      </div>
    </Link>
  );
}
