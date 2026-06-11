import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { productsApi, type ProductFilters } from "@/api/products";
import ProductCard from "@/components/ui/ProductCard";
import { SlidersHorizontal } from "lucide-react";

export default function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const filters: ProductFilters = {
    page: Number(searchParams.get("page")) || 1,
    per_page: 20,
    pet_type: searchParams.get("pet_type") || undefined,
    brand: searchParams.get("brand") || undefined,
    category_id: searchParams.get("category_id") || undefined,
    search: searchParams.get("search") || undefined,
  };

  const { data, isLoading } = useQuery({
    queryKey: ["products", filters],
    queryFn: () => productsApi.list(filters),
    select: (res) => res.data,
  });

  const setPage = (page: number) => {
    const params = new URLSearchParams(searchParams);
    params.set("page", String(page));
    setSearchParams(params);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Productos</h1>
          {data && (
            <p className="text-sm text-gray-400 mt-1">
              {data.pagination.total} productos encontrados
            </p>
          )}
        </div>
        <button className="flex items-center gap-2 px-4 py-2 border border-surface-500 rounded-lg text-sm text-gray-300 hover:bg-surface-700 transition">
          <SlidersHorizontal className="w-4 h-4" />
          Filtros
        </button>
      </div>

      {/* Active filters */}
      {filters.pet_type && (
        <div className="mb-4 flex gap-2">
          <span className="inline-flex items-center gap-1 px-3 py-1 bg-primary-100 text-primary-600 rounded-full text-sm">
            {filters.pet_type}
            <button
              onClick={() => {
                const params = new URLSearchParams(searchParams);
                params.delete("pet_type");
                setSearchParams(params);
              }}
              className="ml-1 hover:text-primary-700"
            >
              &times;
            </button>
          </span>
        </div>
      )}

      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="bg-surface-800 rounded-xl border border-surface-600 animate-pulse">
              <div className="aspect-square bg-surface-700 rounded-t-xl" />
              <div className="p-4 space-y-2">
                <div className="h-4 bg-surface-600 rounded w-3/4" />
                <div className="h-4 bg-surface-600 rounded w-1/2" />
                <div className="h-6 bg-surface-600 rounded w-1/3 mt-2" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {data?.items.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>

          {data && data.pagination.pages > 1 && (
            <div className="flex justify-center gap-2 mt-8">
              {data.pagination.has_prev && (
                <button
                  onClick={() => setPage(data.pagination.page - 1)}
                  className="px-4 py-2 border border-surface-500 rounded-lg text-sm text-gray-300 hover:bg-surface-700"
                >
                  Anterior
                </button>
              )}
              <span className="px-4 py-2 text-sm text-gray-400">
                Página {data.pagination.page} de {data.pagination.pages}
              </span>
              {data.pagination.has_next && (
                <button
                  onClick={() => setPage(data.pagination.page + 1)}
                  className="px-4 py-2 border border-surface-500 rounded-lg text-sm text-gray-300 hover:bg-surface-700"
                >
                  Siguiente
                </button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
