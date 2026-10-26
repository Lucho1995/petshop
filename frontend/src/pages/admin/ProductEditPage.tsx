import { useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Save, Package } from "lucide-react";
import toast from "react-hot-toast";
import { adminApi } from "@/api/admin";

interface AdminProduct {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  base_price: string;
  currency: string;
  pet_type: string | null;
  brand: string | null;
  weight: number | null;
  weight_unit: string | null;
  length_cm: number | null;
  width_cm: number | null;
  height_cm: number | null;
  is_active: boolean;
  is_featured: boolean;
  store_name: string | null;
  created_at: string;
}

const inputClass =
  "w-full px-3 py-2 border border-surface-600 bg-surface-800 text-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500";

export default function ProductEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: product, isLoading } = useQuery<AdminProduct>({
    queryKey: ["admin", "products", id],
    queryFn: () => adminApi.getProduct(id!).then((r) => r.data),
    enabled: !!id,
  });

  const [form, setForm] = useState<Record<string, unknown>>({});

  const updateMutation = useMutation({
    mutationFn: () => adminApi.updateProduct(id!, form),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
      toast.success("Producto actualizado");
      navigate("/admin/products");
    },
    onError: () => toast.error("Error al guardar"),
  });

  if (isLoading || !product) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-6 bg-surface-700 rounded w-48" />
        <div className="h-4 bg-surface-700 rounded w-full" />
        <div className="h-4 bg-surface-700 rounded w-full" />
      </div>
    );
  }

  const handleChange = (key: string, value: unknown) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <div className="max-w-3xl">
      <div className="flex items-center gap-3 mb-6">
        <Link
          to="/admin/products"
          className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-surface-700 transition"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <Package className="w-6 h-6 text-primary-600" />
        <h1 className="text-2xl font-semibold tracking-tight text-white">Editar producto</h1>
      </div>

      <div className="bg-surface-800 rounded-2xl border border-surface-600 p-6 space-y-4">
        <div>
          <label className="block text-xs font-medium text-gray-300 mb-1">Nombre</label>
          <input
            defaultValue={product.name}
            onChange={(e) => handleChange("name", e.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-300 mb-1">Slug</label>
          <input
            defaultValue={product.slug}
            disabled
            className={`${inputClass} opacity-50 cursor-not-allowed`}
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-300 mb-1">Descripción</label>
          <textarea
            defaultValue={product.description || ""}
            onChange={(e) => handleChange("description", e.target.value)}
            rows={4}
            className={inputClass}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-gray-300 mb-1">Precio base</label>
            <input
              type="number"
              step="0.01"
              defaultValue={product.base_price}
              onChange={(e) => handleChange("base_price", e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-300 mb-1">Moneda</label>
            <input
              defaultValue={product.currency || "ARS"}
              onChange={(e) => handleChange("currency", e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-gray-300 mb-1">Marca</label>
            <input
              defaultValue={product.brand || ""}
              onChange={(e) => handleChange("brand", e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-300 mb-1">Tipo de mascota</label>
            <select
              defaultValue={product.pet_type || ""}
              onChange={(e) => handleChange("pet_type", e.target.value || null)}
              className={inputClass}
            >
              <option value="">—</option>
              <option value="dog">Perro</option>
              <option value="cat">Gato</option>
              <option value="bird">Ave</option>
              <option value="fish">Pez</option>
              <option value="rodent">Roedor</option>
              <option value="reptile">Reptil</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-gray-300 mb-1">Peso</label>
            <input
              type="number"
              step="any"
              defaultValue={product.weight ?? ""}
              onChange={(e) => handleChange("weight", e.target.value ? parseFloat(e.target.value) : null)}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-300 mb-1">Unidad</label>
            <select
              defaultValue={product.weight_unit === "g" ? "g" : "kg"}
              onChange={(e) => handleChange("weight_unit", e.target.value)}
              className={inputClass}
            >
              <option value="kg">kg</option>
              <option value="g">g</option>
            </select>
          </div>
        </div>

        <fieldset>
          <legend className="block text-xs font-medium text-gray-300 mb-1">Medidas del paquete (cm)</legend>
          <div className="grid grid-cols-3 gap-4">
            {([["length_cm", "Largo"], ["width_cm", "Ancho"], ["height_cm", "Alto"]] as const).map(([key, label]) => (
              <input
                key={key}
                type="number"
                min={0}
                step="any"
                aria-label={`${label} (cm)`}
                placeholder={label}
                defaultValue={product[key] ?? ""}
                onChange={(e) => handleChange(key, e.target.value ? parseFloat(e.target.value) : null)}
                className={inputClass}
              />
            ))}
          </div>
          <p className="mt-1 text-xs text-gray-500">Las empresas de envío cobran por peso o volumen. Sin medidas se usa una caja estándar de 30×20×15.</p>
        </fieldset>

        <div>
          <label className="block text-xs font-medium text-gray-300 mb-1">Tienda</label>
          <input
            defaultValue={product.store_name || "—"}
            disabled
            className={`${inputClass} opacity-50 cursor-not-allowed`}
          />
        </div>

        <div className="flex justify-end pt-4">
          <button
            onClick={() => updateMutation.mutate()}
            disabled={updateMutation.isPending}
            className="flex items-center gap-2 px-5 py-2.5 bg-primary-600 hover:bg-primary-500 disabled:opacity-50 text-on-primary rounded-lg text-sm font-medium transition"
          >
            <Save className="w-4 h-4" />
            Guardar cambios
          </button>
        </div>
      </div>
    </div>
  );
}
