import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Search, Plus, Pencil, Trash2, X, Save, ChevronDown, ChevronRight, MapPin, Globe } from "lucide-react";
import { EmptyState } from "@/components/admin/ui";
import toast from "react-hot-toast";
import { adminApi } from "@/api/admin";

interface Country {
  id: string;
  name: string;
  code: string;
  phone_code?: string;
  is_active: boolean;
}

interface Province {
  id: string;
  country_id: string;
  name: string;
  code?: string;
  is_active: boolean;
}

const emptyCountry = { name: "", code: "", phone_code: "" };
const emptyProvince = { name: "", code: "" };

const inputClass =
  "w-full px-3 py-2 border border-surface-600 bg-surface-800 text-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500";

export default function CountriesPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [expandedCountryId, setExpandedCountryId] = useState<string | null>(null);

  // Country form
  const [showCountryForm, setShowCountryForm] = useState(false);
  const [editingCountryId, setEditingCountryId] = useState<string | null>(null);
  const [countryForm, setCountryForm] = useState({ ...emptyCountry });

  // Province form
  const [showProvinceForm, setShowProvinceForm] = useState(false);
  const [editingProvinceId, setEditingProvinceId] = useState<string | null>(null);
  const [provinceForm, setProvinceForm] = useState({ ...emptyProvince });

  const { data: countriesData, isLoading: countriesLoading } = useQuery({
    queryKey: ["admin", "countries"],
    queryFn: () => adminApi.listCountries({ per_page: 100 }).then((r) => r.data),
  });

  const { data: provincesData, isLoading: provincesLoading } = useQuery({
    queryKey: ["admin", "provinces", expandedCountryId],
    queryFn: () =>
      adminApi.listProvinces({ country_id: expandedCountryId!, per_page: 100 }).then((r) => r.data),
    enabled: !!expandedCountryId,
  });

  const invalidateCountries = () =>
    queryClient.invalidateQueries({ queryKey: ["admin", "countries"] });
  const invalidateProvinces = () =>
    queryClient.invalidateQueries({ queryKey: ["admin", "provinces"] });

  const resetCountryForm = () => {
    setCountryForm({ ...emptyCountry });
    setEditingCountryId(null);
    setShowCountryForm(false);
  };

  const resetProvinceForm = () => {
    setProvinceForm({ ...emptyProvince });
    setEditingProvinceId(null);
    setShowProvinceForm(false);
  };

  const countrySaveMutation = useMutation({
    mutationFn: () =>
      editingCountryId
        ? adminApi.updateCountry(editingCountryId, countryForm)
        : adminApi.createCountry(countryForm),
    onSuccess: () => {
      invalidateCountries();
      toast.success(editingCountryId ? "País actualizado" : "País agregado");
      resetCountryForm();
    },
    onError: () => toast.error("Error al guardar país"),
  });

  const countryDeleteMutation = useMutation({
    mutationFn: (id: string) => adminApi.deleteCountry(id),
    onSuccess: () => {
      invalidateCountries();
      toast.success("País eliminado");
    },
    onError: () => toast.error("Error al eliminar país"),
  });

  const provinceSaveMutation = useMutation({
    mutationFn: () => {
      const payload = { ...provinceForm, country_id: expandedCountryId! };
      return editingProvinceId
        ? adminApi.updateProvince(editingProvinceId, payload)
        : adminApi.createProvince(payload);
    },
    onSuccess: () => {
      invalidateProvinces();
      toast.success(editingProvinceId ? "Provincia actualizada" : "Provincia agregada");
      resetProvinceForm();
    },
    onError: () => toast.error("Error al guardar provincia"),
  });

  const provinceDeleteMutation = useMutation({
    mutationFn: (id: string) => adminApi.deleteProvince(id),
    onSuccess: () => {
      invalidateProvinces();
      toast.success("Provincia eliminada");
    },
    onError: () => toast.error("Error al eliminar provincia"),
  });

  const filteredCountries = (countriesData?.items as Country[] | undefined)?.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.code.toLowerCase().includes(search.toLowerCase())
  );

  const startEditCountry = (country: Country) => {
    setCountryForm({
      name: country.name,
      code: country.code,
      phone_code: country.phone_code || "",
    });
    setEditingCountryId(country.id);
    setShowCountryForm(true);
  };

  const startEditProvince = (province: Province) => {
    setProvinceForm({
      name: province.name,
      code: province.code || "",
    });
    setEditingProvinceId(province.id);
    setShowProvinceForm(true);
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div><h1 className="text-2xl font-semibold tracking-tight text-white">Países</h1><p className="mt-1 text-sm text-gray-400">Países y provincias disponibles para las direcciones de envío.</p></div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Buscar país..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 pr-4 py-2 border border-surface-600 bg-surface-800 text-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 placeholder:text-gray-500"
            />
          </div>
          <button
            onClick={() => {
              resetCountryForm();
              setShowCountryForm(true);
            }}
            className="flex items-center gap-2 px-4 py-2 bg-primary-600 hover:bg-primary-500 text-on-primary rounded-lg text-sm font-medium transition"
          >
            <Plus className="w-4 h-4" />
            Agregar país
          </button>
        </div>
      </div>

      {/* Country form */}
      {showCountryForm && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            countrySaveMutation.mutate();
          }}
          className="border border-surface-600 rounded-lg p-4 mb-6 space-y-3 bg-surface-800"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">
              {editingCountryId ? "Editar país" : "Nuevo país"}
            </h3>
            <button type="button" onClick={resetCountryForm} className="text-gray-500 hover:text-gray-300">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1">Nombre *</label>
              <input
                required
                value={countryForm.name}
                onChange={(e) => setCountryForm({ ...countryForm, name: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1">Código ISO *</label>
              <input
                required
                value={countryForm.code}
                onChange={(e) => setCountryForm({ ...countryForm, code: e.target.value })}
                className={inputClass}
                placeholder="AR, US, MX..."
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1">Código telefónico</label>
              <input
                value={countryForm.phone_code}
                onChange={(e) => setCountryForm({ ...countryForm, phone_code: e.target.value })}
                className={inputClass}
                placeholder="+54, +1..."
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={countrySaveMutation.isPending}
              className="flex items-center gap-2 px-4 py-2 bg-primary-600 hover:bg-primary-500 disabled:opacity-50 text-on-primary rounded-lg text-sm font-medium transition"
            >
              <Save className="w-4 h-4" />
              Guardar
            </button>
          </div>
        </form>
      )}

      {/* Countries list */}
      <div className="space-y-3">
        {countriesLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="bg-surface-800 rounded-2xl border border-surface-600 p-4 animate-pulse">
              <div className="h-4 bg-surface-600 rounded w-40" />
            </div>
          ))
        ) : (
          filteredCountries?.map((country) => {
            const isExpanded = expandedCountryId === country.id;
            const provinces = (provincesData?.items as Province[] | undefined)?.filter(
              (p) => p.country_id === country.id
            ) || [];
            return (
              <div key={country.id} className="bg-surface-800 rounded-2xl border border-surface-600 overflow-hidden">
                <div className="flex items-center justify-between px-6 py-4 hover:bg-surface-700 transition">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => {
                        setExpandedCountryId(isExpanded ? null : country.id);
                        resetProvinceForm();
                      }}
                      className="text-gray-400 hover:text-white"
                    >
                      {isExpanded ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
                    </button>
                    <div>
                      <div className="text-sm font-medium text-white">{country.name}</div>
                      <div className="text-xs text-gray-400">{country.code} {country.phone_code ? `• ${country.phone_code}` : ""}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => startEditCountry(country)}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-gray-400 transition hover:bg-surface-700 hover:text-primary-600"
                      title="Editar país"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => countryDeleteMutation.mutate(country.id)}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-gray-400 transition hover:bg-surface-700 hover:text-red-500"
                      title="Eliminar país"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Provinces section */}
                {isExpanded && (
                  <div className="border-t border-surface-600 px-6 py-4 bg-surface-900">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-primary-600" />
                        Provincias
                      </h3>
                      <button
                        onClick={() => {
                          resetProvinceForm();
                          setShowProvinceForm(true);
                        }}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-primary-600 hover:bg-primary-500 text-on-primary rounded-lg text-xs font-medium transition"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Agregar provincia
                      </button>
                    </div>

                    {/* Province form */}
                    {showProvinceForm && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          provinceSaveMutation.mutate();
                        }}
                        className="border border-surface-600 rounded-lg p-3 mb-4 space-y-3 bg-surface-800"
                      >
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-semibold text-white">
                            {editingProvinceId ? "Editar provincia" : "Nueva provincia"}
                          </h4>
                          <button type="button" onClick={resetProvinceForm} className="text-gray-500 hover:text-gray-300">
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-medium text-gray-300 mb-1">Nombre *</label>
                            <input
                              required
                              value={provinceForm.name}
                              onChange={(e) => setProvinceForm({ ...provinceForm, name: e.target.value })}
                              className={inputClass}
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-gray-300 mb-1">Código</label>
                            <input
                              value={provinceForm.code}
                              onChange={(e) => setProvinceForm({ ...provinceForm, code: e.target.value })}
                              className={inputClass}
                              placeholder="BA, CA, TX..."
                            />
                          </div>
                        </div>
                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={provinceSaveMutation.isPending}
                            className="flex items-center gap-2 px-3 py-1.5 bg-primary-600 hover:bg-primary-500 disabled:opacity-50 text-on-primary rounded-lg text-xs font-medium transition"
                          >
                            <Save className="w-3.5 h-3.5" />
                            Guardar
                          </button>
                        </div>
                      </form>
                    )}

                    {/* Provinces table */}
                    {provincesLoading ? (
                      <div className="space-y-2">
                        {Array.from({ length: 3 }).map((_, i) => (
                          <div key={i} className="h-8 bg-surface-700 rounded animate-pulse" />
                        ))}
                      </div>
                    ) : provinces.length === 0 ? (
                      <p className="text-sm text-gray-500">No hay provincias registradas.</p>
                    ) : (
                      <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="border-b border-surface-600">
                          <tr>
                            <th className="text-left px-2 py-2 text-xs font-medium text-gray-400 uppercase">Nombre</th>
                            <th className="text-left px-2 py-2 text-xs font-medium text-gray-400 uppercase">Código</th>
                            <th className="px-2 py-2"></th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-surface-600">
                          {provinces.map((province) => (
                            <tr key={province.id} className="hover:bg-surface-700/50">
                              <td className="px-2 py-2 text-sm text-white">{province.name}</td>
                              <td className="px-2 py-2 text-sm text-gray-400">{province.code || "—"}</td>
                              <td className="px-2 py-2">
                                <div className="flex items-center justify-end gap-1">
                                  <button
                                    onClick={() => startEditProvince(province)}
                                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-gray-400 transition hover:bg-surface-700 hover:text-primary-600"
                                    title="Editar provincia"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => provinceDeleteMutation.mutate(province.id)}
                                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-gray-400 transition hover:bg-surface-700 hover:text-red-500"
                                    title="Eliminar provincia"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
        {!countriesLoading && (!filteredCountries || filteredCountries.length === 0) && (
          <EmptyState
            icon={Globe}
            title="No hay países cargados"
            description="Agregá los países donde vendés para que los clientes puedan elegirlos al cargar su dirección."
            action={
              <button
                onClick={() => {
                  resetCountryForm();
                  setShowCountryForm(true);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-4 py-2 text-sm font-semibold text-on-primary hover:bg-primary-700"
              >
                <Plus className="h-4 w-4" aria-hidden="true" /> Agregar país
              </button>
            }
          />
        )}
      </div>
    </div>
  );
}
