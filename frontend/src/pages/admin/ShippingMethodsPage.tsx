import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Trash2, X } from "lucide-react";
import toast from "react-hot-toast";
import { adminApi } from "@/api/admin";
import Button from "@/components/ui/Button";

interface ShippingMethod {
  id: string;
  code: string;
  name: string;
  description: string | null;
  carrier: string;
  icon_url: string | null;
  is_active: boolean;
  sort_order: number;
  base_cost: string;
  free_shipping_threshold: string | null;
  estimated_days_min: number;
  estimated_days_max: number;
  max_weight_kg: number | null;
  zones: Record<string, unknown>[];
  created_at: string;
}

const emptyForm = {
  code: "",
  name: "",
  description: "",
  carrier: "own",
  icon_url: "",
  is_active: true,
  sort_order: 0,
  base_cost: 0,
  free_shipping_threshold: null as number | null,
  estimated_days_min: 1,
  estimated_days_max: 5,
  max_weight_kg: null as number | null,
};

export default function ShippingMethodsPage() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "shipping-methods"],
    queryFn: () => adminApi.listShippingMethods().then((r) => r.data),
  });

  const createMutation = useMutation({
    mutationFn: (data: Record<string, unknown>) => adminApi.createShippingMethod(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "shipping-methods"] });
      toast.success("Método de envío creado");
      resetForm();
    },
    onError: () => toast.error("Error al crear"),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Record<string, unknown> }) =>
      adminApi.updateShippingMethod(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "shipping-methods"] });
      toast.success("Método de envío actualizado");
      resetForm();
    },
    onError: () => toast.error("Error al actualizar"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => adminApi.deleteShippingMethod(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "shipping-methods"] });
      toast.success("Método de envío desactivado");
    },
  });

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
    setShowForm(false);
  };

  const openEdit = (sm: ShippingMethod) => {
    setForm({
      code: sm.code,
      name: sm.name,
      description: sm.description || "",
      carrier: sm.carrier,
      icon_url: sm.icon_url || "",
      is_active: sm.is_active,
      sort_order: sm.sort_order,
      base_cost: Number(sm.base_cost),
      free_shipping_threshold: sm.free_shipping_threshold ? Number(sm.free_shipping_threshold) : null,
      estimated_days_min: sm.estimated_days_min,
      estimated_days_max: sm.estimated_days_max,
      max_weight_kg: sm.max_weight_kg,
    });
    setEditingId(sm.id);
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingId) {
      updateMutation.mutate({ id: editingId, data: form });
    } else {
      createMutation.mutate(form);
    }
  };

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-white">Métodos de envío</h1>
        <Button onClick={() => { resetForm(); setShowForm(true); }}>
          <Plus className="w-4 h-4 mr-1" /> Crear
        </Button>
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-surface-800 border border-surface-600 rounded-xl shadow-xl p-6 max-w-lg w-full mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-white">
                {editingId ? "Editar método de envío" : "Nuevo método de envío"}
              </h2>
              <button onClick={resetForm} className="text-gray-500 hover:text-gray-300">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Código</label>
                  <input
                    required
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    className="w-full border border-surface-500 bg-surface-700 text-gray-200 rounded-lg px-3 py-2 text-sm"
                    placeholder="standard"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Nombre</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full border border-surface-500 bg-surface-700 text-gray-200 rounded-lg px-3 py-2 text-sm"
                    placeholder="Envío estándar"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Descripción</label>
                <input
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full border border-surface-500 bg-surface-700 text-gray-200 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Transportista</label>
                  <select
                    value={form.carrier}
                    onChange={(e) => setForm({ ...form, carrier: e.target.value })}
                    className="w-full border border-surface-500 bg-surface-700 text-gray-200 rounded-lg px-3 py-2 text-sm"
                  >
                    <option value="own">Propio</option>
                    <option value="oca">OCA</option>
                    <option value="andreani">Andreani</option>
                    <option value="correo_argentino">Correo Argentino</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Costo base ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={form.base_cost}
                    onChange={(e) => setForm({ ...form, base_cost: Number(e.target.value) })}
                    className="w-full border border-surface-500 bg-surface-700 text-gray-200 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Días mín.</label>
                  <input
                    type="number"
                    value={form.estimated_days_min}
                    onChange={(e) => setForm({ ...form, estimated_days_min: Number(e.target.value) })}
                    className="w-full border border-surface-500 bg-surface-700 text-gray-200 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Días máx.</label>
                  <input
                    type="number"
                    value={form.estimated_days_max}
                    onChange={(e) => setForm({ ...form, estimated_days_max: Number(e.target.value) })}
                    className="w-full border border-surface-500 bg-surface-700 text-gray-200 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Envío gratis desde ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={form.free_shipping_threshold ?? ""}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        free_shipping_threshold: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    className="w-full border border-surface-500 bg-surface-700 text-gray-200 rounded-lg px-3 py-2 text-sm"
                    placeholder="Sin límite"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Orden</label>
                  <input
                    type="number"
                    value={form.sort_order}
                    onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) })}
                    className="w-full border border-surface-500 bg-surface-700 text-gray-200 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                  className="accent-primary-600"
                />
                <label className="text-sm text-gray-300">Activo</label>
              </div>
              <div className="flex gap-2 pt-2">
                <Button type="submit" isLoading={createMutation.isPending || updateMutation.isPending}>
                  {editingId ? "Guardar" : "Crear"}
                </Button>
                <Button type="button" variant="outline" onClick={resetForm}>
                  Cancelar
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="bg-surface-800 rounded-xl border border-surface-600 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-surface-700 border-b border-surface-600">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-gray-400">Nombre</th>
              <th className="text-left px-4 py-3 font-medium text-gray-400">Código</th>
              <th className="text-left px-4 py-3 font-medium text-gray-400">Transportista</th>
              <th className="text-left px-4 py-3 font-medium text-gray-400">Costo</th>
              <th className="text-left px-4 py-3 font-medium text-gray-400">Plazo</th>
              <th className="text-left px-4 py-3 font-medium text-gray-400">Estado</th>
              <th className="text-right px-4 py-3 font-medium text-gray-400">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-600">
            {isLoading ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-gray-400">Cargando...</td>
              </tr>
            ) : !data?.items?.length ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-gray-400">No hay métodos de envío</td>
              </tr>
            ) : (
              data.items.map((sm: ShippingMethod) => (
                <tr key={sm.id} className="hover:bg-surface-700">
                  <td className="px-4 py-3 font-medium text-white">{sm.name}</td>
                  <td className="px-4 py-3 text-gray-500">{sm.code}</td>
                  <td className="px-4 py-3 text-gray-500 capitalize">{sm.carrier.replace("_", " ")}</td>
                  <td className="px-4 py-3 text-gray-500">
                    {Number(sm.base_cost) === 0 ? "Gratis" : `$${Number(sm.base_cost).toLocaleString("es-AR")}`}
                  </td>
                  <td className="px-4 py-3 text-gray-500">{sm.estimated_days_min}-{sm.estimated_days_max} días</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                      sm.is_active ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
                    }`}>
                      {sm.is_active ? "Activo" : "Inactivo"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => openEdit(sm)} className="p-1.5 text-gray-500 hover:text-primary-600">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => {
                          if (window.confirm("¿Desactivar este método de envío?")) deleteMutation.mutate(sm.id);
                        }}
                        className="p-1.5 text-gray-500 hover:text-red-400"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
