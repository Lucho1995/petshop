import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Trash2, X } from "lucide-react";
import toast from "react-hot-toast";
import { adminApi } from "@/api/admin";
import { paymentGatewaysApi } from "@/api/paymentGateways";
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
  account_id: string | null;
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
  account_id: null as string | null,
};

export default function PaymentMethodsPage() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [installmentsInput, setInstallmentsInput] = useState("1");
  const { data: gatewayAccounts } = useQuery({
    queryKey: ["admin", "payment-gateways", "accounts"],
    queryFn: () => paymentGatewaysApi.accounts().then((r) => r.data),
  });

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
      account_id: pm.account_id,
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
    <div>
      <div className="flex items-center justify-between mb-6">
        <div><h1 className="text-2xl font-semibold tracking-tight text-white">Medios de pago</h1><p className="mt-1 text-sm text-gray-400">Formas de pago que ve el cliente en el checkout.</p></div>
        <Button onClick={() => { resetForm(); setShowForm(true); }}>
          <Plus className="w-4 h-4 mr-1" /> Crear
        </Button>
      </div>

      {/* Form modal */}
      {showForm && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-4">
          <div className="bg-surface-800 border border-surface-600 rounded-2xl shadow-xl p-6 max-w-lg w-full mx-4 max-h-[90vh] overflow-y-auto">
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
                    className="w-full rounded-xl border border-surface-600 bg-surface-800 px-3 py-2 text-sm text-gray-200 placeholder:text-gray-500 transition focus:border-transparent focus:outline-none focus:ring-2 focus:ring-primary-500"
                    placeholder="mercadopago"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Nombre</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full rounded-xl border border-surface-600 bg-surface-800 px-3 py-2 text-sm text-gray-200 placeholder:text-gray-500 transition focus:border-transparent focus:outline-none focus:ring-2 focus:ring-primary-500"
                    placeholder="Mercado Pago"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Descripción</label>
                <input
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full rounded-xl border border-surface-600 bg-surface-800 px-3 py-2 text-sm text-gray-200 placeholder:text-gray-500 transition focus:border-transparent focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Proveedor</label>
                  <select
                    value={form.provider}
                    onChange={(e) => setForm({ ...form, provider: e.target.value, account_id: null })}
                    className="w-full rounded-xl border border-surface-600 bg-surface-800 px-3 py-2 text-sm text-gray-200 placeholder:text-gray-500 transition focus:border-transparent focus:outline-none focus:ring-2 focus:ring-primary-500"
                  >
                    <option value="manual">Manual</option>
                    <option value="mercadopago">Mercado Pago</option>
                    <option value="stripe">Stripe</option>
                  </select>
                </div>
                {form.provider !== "manual" && (
                  <div>
                    <label htmlFor="pm-account" className="block text-sm font-medium text-gray-300 mb-1">Cuenta que cobra</label>
                    <select
                      id="pm-account"
                      value={form.account_id ?? ""}
                      onChange={(e) => setForm({ ...form, account_id: e.target.value || null })}
                      className="w-full rounded-xl border border-surface-600 bg-surface-800 px-3 py-2 text-sm text-gray-200 transition focus:border-transparent focus:outline-none focus:ring-2 focus:ring-primary-500"
                    >
                      <option value="">Variables de entorno (legado)</option>
                      {gatewayAccounts?.filter((a) => a.gateway === form.provider).map((a) => (
                        <option key={a.id} value={a.id}>{a.name}{a.environment === "sandbox" ? " (pruebas)" : ""}</option>
                      ))}
                    </select>
                  </div>
                )}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Recargo %</label>
                  <input
                    type="number"
                    step="0.01"
                    value={form.surcharge_percent}
                    onChange={(e) => setForm({ ...form, surcharge_percent: Number(e.target.value) })}
                    className="w-full rounded-xl border border-surface-600 bg-surface-800 px-3 py-2 text-sm text-gray-200 placeholder:text-gray-500 transition focus:border-transparent focus:outline-none focus:ring-2 focus:ring-primary-500"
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
                    className="w-full rounded-xl border border-surface-600 bg-surface-800 px-3 py-2 text-sm text-gray-200 placeholder:text-gray-500 transition focus:border-transparent focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Orden</label>
                  <input
                    type="number"
                    value={form.sort_order}
                    onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) })}
                    className="w-full rounded-xl border border-surface-600 bg-surface-800 px-3 py-2 text-sm text-gray-200 placeholder:text-gray-500 transition focus:border-transparent focus:outline-none focus:ring-2 focus:ring-primary-500"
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
                  className="w-full rounded-xl border border-surface-600 bg-surface-800 px-3 py-2 text-sm text-gray-200 placeholder:text-gray-500 transition focus:border-transparent focus:outline-none focus:ring-2 focus:ring-primary-500"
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
      <div className="bg-surface-800 rounded-2xl border border-surface-600 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-surface-900 border-b border-surface-600">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-400 whitespace-nowrap">Nombre</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-400 whitespace-nowrap">Código</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-400 whitespace-nowrap">Proveedor</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-400 whitespace-nowrap">Recargo</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-400 whitespace-nowrap">Cuotas</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-400 whitespace-nowrap">Estado</th>
              <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-gray-400"><span className="sr-only">Acciones</span></th>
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
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-gray-400 transition hover:bg-surface-700 hover:text-primary-600"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => {
                          if (window.confirm("¿Desactivar este medio de pago?")) {
                            deleteMutation.mutate(pm.id);
                          }
                        }}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-gray-400 transition hover:bg-surface-700 hover:text-red-400"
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
