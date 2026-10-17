import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Trash2, X } from "lucide-react";
import toast from "react-hot-toast";
import { adminApi } from "@/api/admin";
import Button from "@/components/ui/Button";

interface PaymentMethod {
  id: string;
  code: string;
  name: string;
  description: string | null;
  provider: string;
  icon_url: string | null;
  is_active: boolean;
  sort_order: number;
  min_amount: string;
  max_amount: string | null;
  surcharge_percent: string;
  installments_available: number[];
  created_at: string;
}

const emptyForm = {
  code: "",
  name: "",
  description: "",
  provider: "manual",
  icon_url: "",
  is_active: true,
  sort_order: 0,
  min_amount: 0,
  max_amount: null as number | null,
  surcharge_percent: 0,
  installments_available: [1],
};

export default function PaymentMethodsPage() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [installmentsInput, setInstallmentsInput] = useState("1");

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "payment-methods"],
    queryFn: () => adminApi.listPaymentMethods().then((r) => r.data),
  });

  const createMutation = useMutation({
    mutationFn: (data: Record<string, unknown>) => adminApi.createPaymentMethod(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "payment-methods"] });
      toast.success("Medio de pago creado");
      resetForm();
    },
    onError: () => toast.error("Error al crear"),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Record<string, unknown> }) =>
      adminApi.updatePaymentMethod(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "payment-methods"] });
      toast.success("Medio de pago actualizado");
      resetForm();
    },
    onError: () => toast.error("Error al actualizar"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => adminApi.deletePaymentMethod(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "payment-methods"] });
      toast.success("Medio de pago desactivado");
    },
  });

  const resetForm = () => {
    setForm(emptyForm);
    setInstallmentsInput("1");
    setEditingId(null);
    setShowForm(false);
  };

  const openEdit = (pm: PaymentMethod) => {
    setForm({
      code: pm.code,
      name: pm.name,
      description: pm.description || "",
      provider: pm.provider,
      icon_url: pm.icon_url || "",
      is_active: pm.is_active,
      sort_order: pm.sort_order,
      min_amount: Number(pm.min_amount),
      max_amount: pm.max_amount ? Number(pm.max_amount) : null,
      surcharge_percent: Number(pm.surcharge_percent),
      installments_available: pm.installments_available || [1],
    });
    setInstallmentsInput((pm.installments_available || [1]).join(", "));
    setEditingId(pm.id);
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const installments = installmentsInput
      .split(",")
      .map((s) => parseInt(s.trim()))
      .filter((n) => !isNaN(n) && n > 0);

    const payload = { ...form, installments_available: installments };

    if (editingId) {
      updateMutation.mutate({ id: editingId, data: payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-white">Medios de pago</h1>
        <Button onClick={() => { resetForm(); setShowForm(true); }}>
          <Plus className="w-4 h-4 mr-1" /> Crear
        </Button>
      </div>

      {/* Form modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-surface-800 border border-surface-600 rounded-xl shadow-xl p-6 max-w-lg w-full mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-white">
                {editingId ? "Editar medio de pago" : "Nuevo medio de pago"}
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
                    placeholder="mercadopago"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Nombre</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full border border-surface-500 bg-surface-700 text-gray-200 rounded-lg px-3 py-2 text-sm"
                    placeholder="Mercado Pago"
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
                  <label className="block text-sm font-medium text-gray-300 mb-1">Proveedor</label>
                  <select
                    value={form.provider}
                    onChange={(e) => setForm({ ...form, provider: e.target.value })}
                    className="w-full border border-surface-500 bg-surface-700 text-gray-200 rounded-lg px-3 py-2 text-sm"
                  >
                    <option value="manual">Manual</option>
                    <option value="mercadopago">Mercado Pago</option>
                    <option value="stripe">Stripe</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Recargo %</label>
                  <input
                    type="number"
                    step="0.01"
                    value={form.surcharge_percent}
                    onChange={(e) => setForm({ ...form, surcharge_percent: Number(e.target.value) })}
                    className="w-full border border-surface-500 bg-surface-700 text-gray-200 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Monto mínimo</label>
                  <input
                    type="number"
                    value={form.min_amount}
                    onChange={(e) => setForm({ ...form, min_amount: Number(e.target.value) })}
                    className="w-full border border-surface-500 bg-surface-700 text-gray-200 rounded-lg px-3 py-2 text-sm"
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
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">
                  Cuotas disponibles (separadas por coma)
                </label>
                <input
                  value={installmentsInput}
                  onChange={(e) => setInstallmentsInput(e.target.value)}
                  className="w-full border border-surface-500 bg-surface-700 text-gray-200 rounded-lg px-3 py-2 text-sm"
                  placeholder="1, 3, 6, 12"
                />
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

      {/* Table */}
      <div className="bg-surface-800 rounded-xl border border-surface-600 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-surface-700 border-b border-surface-600">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-gray-400">Nombre</th>
              <th className="text-left px-4 py-3 font-medium text-gray-400">Código</th>
              <th className="text-left px-4 py-3 font-medium text-gray-400">Proveedor</th>
              <th className="text-left px-4 py-3 font-medium text-gray-400">Recargo</th>
              <th className="text-left px-4 py-3 font-medium text-gray-400">Cuotas</th>
              <th className="text-left px-4 py-3 font-medium text-gray-400">Estado</th>
              <th className="text-right px-4 py-3 font-medium text-gray-400">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-600">
            {isLoading ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-gray-400">
                  Cargando...
                </td>
              </tr>
            ) : !data?.items?.length ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-gray-400">
                  No hay medios de pago
                </td>
              </tr>
            ) : (
              data.items.map((pm: PaymentMethod) => (
                <tr key={pm.id} className="hover:bg-surface-700">
                  <td className="px-4 py-3 font-medium text-white">{pm.name}</td>
                  <td className="px-4 py-3 text-gray-500">{pm.code}</td>
                  <td className="px-4 py-3 text-gray-500 capitalize">{pm.provider}</td>
                  <td className="px-4 py-3 text-gray-500">{pm.surcharge_percent}%</td>
                  <td className="px-4 py-3 text-gray-500">
                    {pm.installments_available?.join(", ") || "-"}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        pm.is_active
                          ? "bg-green-100 text-green-800"
                          : "bg-red-100 text-red-800"
                      }`}
                    >
                      {pm.is_active ? "Activo" : "Inactivo"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => openEdit(pm)}
                        className="p-1.5 text-gray-500 hover:text-primary-600"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => {
                          if (window.confirm("¿Desactivar este medio de pago?")) {
                            deleteMutation.mutate(pm.id);
                          }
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
