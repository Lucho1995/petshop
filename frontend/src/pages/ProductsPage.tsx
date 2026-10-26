import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { PET_TYPES, petTypeLabel } from "@/utils/appointments";
import { useQuery } from "@tanstack/react-query";
import { productsApi, type ProductFilters } from "@/api/products";
import ProductCard from "@/components/ui/ProductCard";
import { PackageSearch, SlidersHorizontal, X } from "lucide-react";
import { cn } from "@/utils/cn";

const FILTER_KEYS = ["pet_type", "category_id", "min_price", "max_price", "search", "brand"] as const;
const fieldClass = "w-full rounded-lg border border-surface-500 bg-surface-800 px-3 py-2 text-sm text-white focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/30";

export default function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [showFilters, setShowFilters] = useState(false);

  const num = (k: string) => (searchParams.get(k) ? Number(searchParams.get(k)) : undefined);
  const filters: ProductFilters = {
    page: Number(searchParams.get("page")) || 1,
    per_page: 20,
    pet_type: searchParams.get("pet_type") || undefined,
    brand: searchParams.get("brand") || undefined,
    category_id: searchParams.get("category_id") || undefined,
    search: searchParams.get("search") || undefined,
    min_price: num("min_price"),
    max_price: num("max_price"),
  };

  // Draft values in the panel; they only hit the URL (and the API) on "Aplicar".
  const [draft, setDraft] = useState({
    pet_type: filters.pet_type ?? "",
    category_id: filters.category_id ?? "",
    min_price: searchParams.get("min_price") ?? "",
    max_price: searchParams.get("max_price") ?? "",
  });

  const { data, isLoading } = useQuery({
    queryKey: ["products", filters],
    queryFn: () => productsApi.list(filters),
    select: (res) => res.data,
  });

  const { data: categories } = useQuery({
    queryKey: ["categories"],
    queryFn: () => productsApi.listCategories().then((r) => r.data),
  });

  const setPage = (page: number) => {
    const params = new URLSearchParams(searchParams);
    params.set("page", String(page));
    setSearchParams(params);
  };

  const applyFilters = () => {
    const params = new URLSearchParams(searchParams);
    Object.entries(draft).forEach(([k, v]) => (v ? params.set(k, v) : params.delete(k)));
    params.delete("page");
    setSearchParams(params);
    setShowFilters(false);
  };

  const removeFilter = (key: string) => {
    const params = new URLSearchParams(searchParams);
    params.delete(key);
    params.delete("page");
    setSearchParams(params);
    if (key in draft) setDraft((d) => ({ ...d, [key]: "" }));
  };

  const clearFilters = () => {
    const params = new URLSearchParams(searchParams);
    FILTER_KEYS.forEach((k) => params.delete(k));
    params.delete("page");
    setSearchParams(params);
    setDraft({ pet_type: "", category_id: "", min_price: "", max_price: "" });
  };

  const money = (v: number) => `$${v.toLocaleString("es-AR")}`;
  const chips: { key: string; label: string }[] = [];
  if (filters.search) chips.push({ key: "search", label: `“${filters.search}”` });
  if (filters.pet_type) chips.push({ key: "pet_type", label: petTypeLabel(filters.pet_type) });
  if (filters.category_id) chips.push({ key: "category_id", label: categories?.find((c) => c.id === filters.category_id)?.name ?? "Categoría" });
  if (filters.brand) chips.push({ key: "brand", label: filters.brand });
  if (filters.min_price != null) chips.push({ key: "min_price", label: `Desde ${money(filters.min_price)}` });
  if (filters.max_price != null) chips.push({ key: "max_price", label: `Hasta ${money(filters.max_price)}` });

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
        <button
          type="button"
          onClick={() => {
            // Re-sync the draft with the URL (it may have changed via nav/footer links)
            if (!showFilters) {
              setDraft({
                pet_type: searchParams.get("pet_type") ?? "",
                category_id: searchParams.get("category_id") ?? "",
                min_price: searchParams.get("min_price") ?? "",
                max_price: searchParams.get("max_price") ?? "",
              });
            }
            setShowFilters(!showFilters);
          }}
          aria-expanded={showFilters}
          aria-controls="product-filters"
          className={cn(
            "flex items-center gap-2 px-4 py-2 border rounded-lg text-sm transition",
            showFilters ? "border-primary-500 text-primary-600" : "border-surface-500 text-gray-300 hover:bg-surface-700"
          )}
        >
          <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
          Filtros{chips.length > 0 && ` (${chips.length})`}
        </button>
      </div>

      {showFilters && (
        <form
          id="product-filters"
          onSubmit={(e) => { e.preventDefault(); applyFilters(); }}
          className="mb-6 grid gap-4 rounded-2xl border border-surface-600 bg-surface-800 p-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div>
            <label htmlFor="f-pet" className="mb-1 block text-xs font-medium text-gray-400">Mascota</label>
            <select id="f-pet" className={fieldClass} value={draft.pet_type} onChange={(e) => setDraft({ ...draft, pet_type: e.target.value })}>
              <option value="">Todas</option>
              {PET_TYPES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="f-cat" className="mb-1 block text-xs font-medium text-gray-400">Categoría</label>
            <select id="f-cat" className={fieldClass} value={draft.category_id} onChange={(e) => setDraft({ ...draft, category_id: e.target.value })}>
              <option value="">Todas</option>
              {categories?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2 lg:col-span-2">
            <div>
              <label htmlFor="f-min" className="mb-1 block text-xs font-medium text-gray-400">Precio desde</label>
              <input id="f-min" type="number" min={0} inputMode="numeric" className={fieldClass} value={draft.min_price} onChange={(e) => setDraft({ ...draft, min_price: e.target.value })} />
            </div>
            <div>
              <label htmlFor="f-max" className="mb-1 block text-xs font-medium text-gray-400">Precio hasta</label>
              <input id="f-max" type="number" min={0} inputMode="numeric" className={fieldClass} value={draft.max_price} onChange={(e) => setDraft({ ...draft, max_price: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end gap-2 sm:col-span-2 lg:col-span-4">
            <button type="button" onClick={clearFilters} className="rounded-lg px-4 py-2 text-sm text-gray-400 hover:bg-surface-700">Limpiar</button>
            <button type="submit" className="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-on-primary hover:bg-primary-700">Aplicar filtros</button>
          </div>
        </form>
      )}

      {/* Active filters */}
      {chips.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {chips.map((c) => (
            <span key={c.key} className="inline-flex items-center gap-1 px-3 py-1 bg-primary-100 text-primary-600 rounded-full text-sm">
              {c.label}
              <button type="button" onClick={() => removeFilter(c.key)} aria-label={`Quitar filtro ${c.label}`} className="ml-1 hover:text-primary-700">
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </span>
          ))}
          {chips.length > 1 && (
            <button type="button" onClick={clearFilters} className="text-sm text-gray-400 underline hover:text-white">Limpiar todo</button>
          )}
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
          {data && data.items.length === 0 && (
            <div className="rounded-2xl border border-dashed border-surface-600 p-12 text-center">
              <PackageSearch className="mx-auto h-10 w-10 text-gray-400" aria-hidden="true" />
              <p className="mt-3 font-semibold text-white">No encontramos productos</p>
              <p className="mt-1 text-sm text-gray-400">Probá con otra búsqueda o quitá algunos filtros.</p>
              {chips.length > 0 && (
                <button type="button" onClick={clearFilters} className="mt-4 rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-on-primary hover:bg-primary-700">
                  Ver todos los productos
                </button>
              )}
            </div>
          )}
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
