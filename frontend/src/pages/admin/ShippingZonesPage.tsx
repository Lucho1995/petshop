import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, Save, MapPin } from "lucide-react";
import toast from "react-hot-toast";
import { adminApi } from "@/api/admin";
import Button from "@/components/ui/Button";

interface ShippingMethodItem {
  id: string;
  name: string;
  code: string;
  carrier: string;
  zones: Zone[];
}

interface Zone {
  name: string;
  states: string[];
  zip_prefixes: string[];
  extra_cost: number;
}

const emptyZone: Zone = { name: "", states: [], zip_prefixes: [], extra_cost: 0 };

const ARGENTINA_PROVINCES = [
  "Buenos Aires", "CABA", "Catamarca", "Chaco", "Chubut", "Córdoba",
  "Corrientes", "Entre Ríos", "Formosa", "Jujuy", "La Pampa", "La Rioja",
  "Mendoza", "Misiones", "Neuquén", "Río Negro", "Salta", "San Juan",
  "San Luis", "Santa Cruz", "Santa Fe", "Santiago del Estero",
  "Tierra del Fuego", "Tucumán",
];

export default function ShippingZonesPage() {
  const queryClient = useQueryClient();
  const [selectedMethodId, setSelectedMethodId] = useState<string | null>(null);
  const [zones, setZones] = useState<Zone[]>([]);
  const [dirty, setDirty] = useState(false);

  const { data: methods, isLoading } = useQuery({
    queryKey: ["admin", "shipping-methods"],
    queryFn: () => adminApi.listShippingMethods().then((r) => r.data),
  });

  const { data: zonesData, isLoading: zonesLoading } = useQuery({
    queryKey: ["admin", "shipping-zones", selectedMethodId],
    queryFn: () => adminApi.getShippingZones(selectedMethodId!).then((r) => r.data as Zone[]),
    enabled: !!selectedMethodId,
  });

  useEffect(() => {
    if (zonesData !== undefined) {
      setZones(Array.isArray(zonesData) ? zonesData : []);
      setDirty(false);
    }
  }, [zonesData]);

  const saveMutation = useMutation({
    mutationFn: () => adminApi.updateShippingZones(selectedMethodId!, zones as unknown as Record<string, unknown>[]),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "shipping-zones", selectedMethodId] });
      toast.success("Zonas guardadas");
      setDirty(false);
    },
    onError: () => toast.error("Error al guardar zonas"),
  });

  const selectMethod = (id: string) => {
    setSelectedMethodId(id);
    setDirty(false);
  };

  const addZone = () => {
    setZones([...zones, { ...emptyZone }]);
    setDirty(true);
  };

  const removeZone = (index: number) => {
    setZones(zones.filter((_, i) => i !== index));
    setDirty(true);
  };

  const updateZone = (index: number, field: keyof Zone, value: unknown) => {
    const updated = [...zones];
    const current = updated[index];
    if (!current) return;
    updated[index] = { ...current, [field]: value };
    setZones(updated);
    setDirty(true);
  };

  const toggleState = (zoneIndex: number, state: string) => {
    const zone = zones[zoneIndex];
    if (!zone) return;
    const states = zone.states.includes(state)
      ? zone.states.filter((s) => s !== state)
      : [...zone.states, state];
    updateZone(zoneIndex, "states", states);
  };

  const selectedMethod = methods?.items?.find((m: ShippingMethodItem) => m.id === selectedMethodId);

  return (
    <div>
      <div className="mb-6"><h1 className="text-2xl font-semibold tracking-tight text-white">Zonas de envío</h1><p className="mt-1 text-sm text-gray-400">Provincias y códigos postales con recargo para cada método de envío.</p></div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Method list */}
        <div className="bg-surface-800 rounded-2xl border border-surface-600 p-4">
          <h2 className="font-semibold text-white mb-3">Métodos de envío</h2>
          {isLoading ? (
            <p className="text-sm text-gray-400">Cargando...</p>
          ) : !methods?.items?.length ? (
            <p className="text-sm text-gray-400">No hay métodos</p>
          ) : (
            <div className="space-y-1">
              {methods.items.map((m: ShippingMethodItem) => (
                <button
                  key={m.id}
                  onClick={() => selectMethod(m.id)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-sm transition ${
                    selectedMethodId === m.id
                      ? "bg-primary-100 text-primary-600 font-medium"
                      : "text-gray-400 hover:bg-surface-700"
                  }`}
                >
                  <div className="font-medium">{m.name}</div>
                  <div className="text-xs text-gray-500 capitalize">{m.carrier.replace("_", " ")}</div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Zones editor */}
        <div className="lg:col-span-3">
          {!selectedMethodId ? (
            <div className="bg-surface-800 rounded-2xl border border-surface-600 p-8 text-center">
              <MapPin className="w-12 h-12 text-gray-600 mx-auto" />
              <p className="text-gray-500 mt-3">
                Seleccioná un método de envío para configurar sus zonas
              </p>
            </div>
          ) : zonesLoading ? (
            <div className="bg-surface-800 rounded-2xl border border-surface-600 p-8 text-center text-gray-400">
              Cargando zonas...
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-white">
                  Zonas de: {selectedMethod?.name}
                </h2>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={addZone}>
                    <Plus className="w-4 h-4 mr-1" /> Agregar zona
                  </Button>
                  {dirty && (
                    <Button onClick={() => saveMutation.mutate()} isLoading={saveMutation.isPending}>
                      <Save className="w-4 h-4 mr-1" /> Guardar
                    </Button>
                  )}
                </div>
              </div>

              {zones.length === 0 ? (
                <div className="bg-surface-800 rounded-2xl border border-surface-600 p-8 text-center">
                  <p className="text-gray-500">
                    No hay zonas configuradas. Agregá una zona para definir cobertura y costos.
                  </p>
                </div>
              ) : (
                zones.map((zone, i) => (
                  <div key={i} className="bg-surface-800 rounded-2xl border border-surface-600 p-5">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1 grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-sm font-medium text-gray-300 mb-1">
                            Nombre de la zona
                          </label>
                          <input
                            value={zone.name}
                            onChange={(e) => updateZone(i, "name", e.target.value)}
                            className="w-full rounded-xl border border-surface-600 bg-surface-800 px-3 py-2 text-sm text-gray-200 placeholder:text-gray-500 transition focus:border-transparent focus:outline-none focus:ring-2 focus:ring-primary-500"
                            placeholder="Ej: AMBA, Interior, Patagonia"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-300 mb-1">
                            Costo adicional ($)
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            value={zone.extra_cost}
                            onChange={(e) => updateZone(i, "extra_cost", Number(e.target.value))}
                            className="w-full rounded-xl border border-surface-600 bg-surface-800 px-3 py-2 text-sm text-gray-200 placeholder:text-gray-500 transition focus:border-transparent focus:outline-none focus:ring-2 focus:ring-primary-500"
                          />
                        </div>
                      </div>
                      <button
                        onClick={() => removeZone(i)}
                        className="ml-3 p-1.5 text-gray-500 hover:text-red-400"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="mb-3">
                      <label className="block text-sm font-medium text-gray-300 mb-1">
                        Prefijos de CP (separados por coma)
                      </label>
                      <input
                        value={zone.zip_prefixes?.join(", ") || ""}
                        onChange={(e) =>
                          updateZone(
                            i,
                            "zip_prefixes",
                            e.target.value.split(",").map((s) => s.trim()).filter(Boolean)
                          )
                        }
                        className="w-full rounded-xl border border-surface-600 bg-surface-800 px-3 py-2 text-sm text-gray-200 placeholder:text-gray-500 transition focus:border-transparent focus:outline-none focus:ring-2 focus:ring-primary-500"
                        placeholder="1000, 1100, 1200"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-300 mb-2">Provincias</label>
                      <div className="flex flex-wrap gap-1.5">
                        {ARGENTINA_PROVINCES.map((prov) => (
                          <button
                            key={prov}
                            type="button"
                            onClick={() => toggleState(i, prov)}
                            className={`px-2 py-1 rounded text-xs font-medium transition ${
                              zone.states.includes(prov)
                                ? "bg-primary-100 text-primary-600 border border-primary-300"
                                : "bg-surface-700 text-gray-400 border border-surface-500 hover:border-gray-500"
                            }`}
                          >
                            {prov}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
