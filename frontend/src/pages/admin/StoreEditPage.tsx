import { useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Save, Store as StoreIcon, MapPin } from "lucide-react";
import toast from "react-hot-toast";
import { adminApi } from "@/api/admin";

interface AdminStore {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logo_url: string | null;
  banner_url: string | null;
  is_active: boolean;
  seller_name: string | null;
  has_physical_store: boolean;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  created_at: string;
}

const inputClass =
  "w-full px-3 py-2 border border-surface-500 bg-surface-700 text-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500";

export default function StoreEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: store, isLoading } = useQuery<AdminStore>({
    queryKey: ["admin", "stores", id],
    queryFn: () => adminApi.getStore(id!).then((r) => r.data),
    enabled: !!id,
  });

  const [form, setForm] = useState<Record<string, unknown>>({});

  const updateMutation = useMutation({
    mutationFn: () => adminApi.updateStore(id!, form),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "stores"] });
      toast.success("Tienda actualizada");
      navigate("/admin/stores");
    },
    onError: () => toast.error("Error al guardar"),
  });

  if (isLoading || !store) {
    return (
      <div className="p-8 space-y-4 animate-pulse">
        <div className="h-6 bg-surface-700 rounded w-48" />
        <div className="h-4 bg-surface-700 rounded w-full" />
        <div className="h-4 bg-surface-700 rounded w-full" />
      </div>
    );
  }

  const handleChange = (key: string, value: unknown) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const hasPhysical = (form.has_physical_store as boolean | undefined) ?? store.has_physical_store;
  const lat = (form.latitude as number | undefined) ?? store.latitude;
  const lng = (form.longitude as number | undefined) ?? store.longitude;
  const address = ((form.address as string | undefined) ?? store.address) || "";

  const mapSrc =
    lat && lng
      ? `https://www.google.com/maps?q=${lat},${lng}&output=embed`
      : address
      ? `https://www.google.com/maps?q=${encodeURIComponent(address)}&output=embed`
      : null;

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <Link
          to="/admin/stores"
          className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-surface-700 transition"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <StoreIcon className="w-6 h-6 text-primary-600" />
        <h1 className="text-2xl font-bold text-white">Editar tienda</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Form */}
        <div className="bg-surface-800 rounded-xl border border-surface-600 p-6 space-y-4">
          <h2 className="text-lg font-semibold text-white mb-2">Información general</h2>

          <div>
            <label className="block text-xs font-medium text-gray-300 mb-1">Nombre</label>
            <input
              defaultValue={store.name}
              onChange={(e) => handleChange("name", e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-300 mb-1">Slug</label>
            <input
              defaultValue={store.slug}
              disabled
              className={`${inputClass} opacity-50 cursor-not-allowed`}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-300 mb-1">Descripción</label>
            <textarea
              defaultValue={store.description || ""}
              onChange={(e) => handleChange("description", e.target.value)}
              rows={3}
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-300 mb-1">Vendedor</label>
            <input
              defaultValue={store.seller_name || "—"}
              disabled
              className={`${inputClass} opacity-50 cursor-not-allowed`}
            />
          </div>

          <div className="flex items-center gap-2 pt-2">
            <input
              type="checkbox"
              id="has_physical_store"
              defaultChecked={store.has_physical_store || false}
              onChange={(e) => handleChange("has_physical_store", e.target.checked)}
              className="w-4 h-4 rounded border-surface-500 bg-surface-700 text-primary-600 focus:ring-primary-500"
            />
            <label htmlFor="has_physical_store" className="text-sm text-gray-200">
              Tienda física
            </label>
          </div>

          {hasPhysical && (
            <div className="space-y-3 pt-2 border-t border-surface-600">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2 pt-2">
                <MapPin className="w-4 h-4 text-primary-600" />
                Ubicación física
              </h3>
              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1">Dirección</label>
                <input
                  defaultValue={store.address || ""}
                  onChange={(e) => handleChange("address", e.target.value)}
                  className={inputClass}
                  placeholder="Av. Libertador 1234, Buenos Aires"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">Latitud</label>
                  <input
                    type="number"
                    step="any"
                    defaultValue={store.latitude ?? ""}
                    onChange={(e) => handleChange("latitude", e.target.value ? parseFloat(e.target.value) : null)}
                    className={inputClass}
                    placeholder="-34.6037"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1">Longitud</label>
                  <input
                    type="number"
                    step="any"
                    defaultValue={store.longitude ?? ""}
                    onChange={(e) => handleChange("longitude", e.target.value ? parseFloat(e.target.value) : null)}
                    className={inputClass}
                    placeholder="-58.3816"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-end pt-4">
            <button
              onClick={() => updateMutation.mutate()}
              disabled={updateMutation.isPending}
              className="flex items-center gap-2 px-5 py-2.5 bg-primary-600 hover:bg-primary-500 disabled:opacity-50 text-black rounded-lg text-sm font-medium transition"
            >
              <Save className="w-4 h-4" />
              Guardar cambios
            </button>
          </div>
        </div>

        {/* Map */}
        {hasPhysical && (
          <div className="bg-surface-800 rounded-xl border border-surface-600 p-6 space-y-4">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <MapPin className="w-5 h-5 text-primary-600" />
              Vista en mapa
            </h2>
            {mapSrc ? (
              <iframe
                src={mapSrc}
                className="w-full h-80 rounded-lg border border-surface-600"
                allowFullScreen
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                title="Ubicación de la tienda"
              />
            ) : (
              <div className="h-80 rounded-lg border border-surface-600 bg-surface-700 flex items-center justify-center text-gray-500 text-sm">
                Ingresá una dirección o coordenadas para ver el mapa
              </div>
            )}
            <p className="text-xs text-gray-500">
              El mapa se actualiza automáticamente al ingresar latitud/longitud o dirección.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
