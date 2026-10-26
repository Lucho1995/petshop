import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import toast from "react-hot-toast";
import { Pencil, Plus, Power } from "lucide-react";
import { adminApi } from "@/api/admin";
import { carriersApi } from "@/api/carriers";
import Button from "@/components/ui/Button";
import { Badge, Modal, PageHeader, TableEmpty, TableSkeleton } from "@/components/admin/ui";
import { field, fieldLabel, iconButton, table } from "@/components/admin/styles";
import { formatMoney } from "@/utils/orders";
import { DELIVERY_LABELS } from "@/utils/shipping";
import { cn } from "@/utils/cn";
import type { AdminShippingMethod, ConnectorInfo, DeliveryType } from "@/types";

interface FormState {
  code: string;
  name: string;
  description: string;
  provider: string;
  account_id: string;
  delivery_type: DeliveryType;
  service_code: string;
  base_cost: string;
  free_shipping_threshold: string;
  markup_percent: string;
  markup_fixed: string;
  round_to: string;
  estimated_days_min: string;
  estimated_days_max: string;
  sort_order: string;
  is_active: boolean;
  zones_only: boolean;
}

const EMPTY: FormState = {
  code: "", name: "", description: "", provider: "flat_rate", account_id: "", delivery_type: "home", service_code: "",
  base_cost: "0", free_shipping_threshold: "", markup_percent: "0", markup_fixed: "0", round_to: "0",
  estimated_days_min: "1", estimated_days_max: "5", sort_order: "0", is_active: true, zones_only: false,
};

const fromMethod = (m: AdminShippingMethod): FormState => ({
  code: m.code, name: m.name, description: m.description ?? "", provider: m.provider, account_id: m.account_id ?? "",
  delivery_type: m.delivery_type, service_code: m.service_code ?? "", base_cost: String(Number(m.base_cost)),
  free_shipping_threshold: m.free_shipping_threshold ? String(Number(m.free_shipping_threshold)) : "",
  markup_percent: String(Number(m.markup_percent)), markup_fixed: String(Number(m.markup_fixed)), round_to: String(m.round_to),
  estimated_days_min: String(m.estimated_days_min), estimated_days_max: String(m.estimated_days_max),
  sort_order: String(m.sort_order), is_active: m.is_active, zones_only: m.zones_only,
});

function MethodForm({ method, providers, onClose }: {
  method: AdminShippingMethod | null;
  providers: ConnectorInfo[];
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [f, setF] = useState<FormState>(method ? fromMethod(method) : EMPTY);
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((s) => ({ ...s, [k]: v }));
  const provider = providers.find((p) => p.key === f.provider);
  const deliveryTypes = provider?.delivery_types ?? ["home"];

  const { data: accounts } = useQuery({
    queryKey: ["admin", "carriers", "accounts"],
    queryFn: () => carriersApi.accounts().then((r) => r.data),
  });
  const platformAccounts = accounts?.filter((a) => a.carrier === f.provider && !a.store_id) ?? [];

  const save = useMutation({
    mutationFn: () => {
      const payload = {
        code: f.code.trim(), name: f.name.trim(), description: f.description.trim() || null, provider: f.provider,
        account_id: provider?.requires_account ? f.account_id || null : null, delivery_type: f.delivery_type,
        service_code: f.service_code.trim() || null, base_cost: Number(f.base_cost || 0),
        free_shipping_threshold: f.free_shipping_threshold === "" ? null : Number(f.free_shipping_threshold),
        markup_percent: Number(f.markup_percent || 0), markup_fixed: Number(f.markup_fixed || 0), round_to: Number(f.round_to || 0),
        estimated_days_min: Number(f.estimated_days_min || 1), estimated_days_max: Number(f.estimated_days_max || 1),
        sort_order: Number(f.sort_order || 0), is_active: f.is_active, zones_only: f.zones_only,
      };
      return method ? adminApi.updateShippingMethod(method.id, payload) : adminApi.createShippingMethod(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "shipping-methods"] });
      toast.success(method ? "Método actualizado" : "Método creado");
      onClose();
    },
    onError: (err) => {
      const details = isAxiosError(err) ? (err.response?.data?.details as Record<string, string[]> | undefined) : undefined;
      toast.error(details?.delivery_type ? "Ese proveedor no ofrece ese tipo de entrega"
        : details?.account_id ? "La conexión no corresponde a ese proveedor"
        : "No se pudo guardar el método");
    },
  });

  const num = (k: keyof FormState, label: string, props: Record<string, unknown> = {}) => (
    <div>
      <label htmlFor={`sm-${k}`} className={fieldLabel}>{label}</label>
      <input id={`sm-${k}`} type="number" className={field} value={String(f[k])} onChange={(e) => set(k, e.target.value as never)} {...props} />
    </div>
  );

  return (
    <Modal title={method ? `Editar ${method.name}` : "Nuevo método de envío"} onClose={onClose} size="lg">
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); if (f.name.trim() && f.code.trim()) save.mutate(); }}>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="sm-name" className={fieldLabel}>Nombre (lo ve el cliente) *</label>
            <input id="sm-name" required className={field} value={f.name} placeholder="Andreani a domicilio" onChange={(e) => set("name", e.target.value)} />
          </div>
          <div>
            <label htmlFor="sm-code" className={fieldLabel}>Código interno *</label>
            <input id="sm-code" required className={field} value={f.code} placeholder="andreani_home" onChange={(e) => set("code", e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="sm-desc" className={fieldLabel}>Descripción (opcional)</label>
            <input id="sm-desc" className={field} value={f.description} onChange={(e) => set("description", e.target.value)} />
          </div>
        </div>

        <fieldset className="space-y-3 rounded-xl border border-surface-600 p-4">
          <legend className="px-1 text-sm font-semibold text-white">Cálculo del precio</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="sm-provider" className={fieldLabel}>Calculadora</label>
              <select id="sm-provider" className={field} value={f.provider} onChange={(e) => {
                const p = providers.find((x) => x.key === e.target.value);
                setF((s) => ({ ...s, provider: e.target.value, account_id: "",
                  delivery_type: (p?.delivery_types ?? ["home"]).includes(s.delivery_type) ? s.delivery_type : (p?.delivery_types?.[0] ?? "home") }));
              }}>
                {providers.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
              </select>
              {provider && <p className="mt-1 text-xs text-gray-500">{provider.description}</p>}
            </div>
            <div>
              <label htmlFor="sm-delivery" className={fieldLabel}>Entrega</label>
              <select id="sm-delivery" className={field} value={f.delivery_type} onChange={(e) => set("delivery_type", e.target.value as DeliveryType)}>
                {deliveryTypes.map((d) => <option key={d} value={d}>{DELIVERY_LABELS[d]}</option>)}
              </select>
            </div>
            {provider?.requires_account && (
              <>
                <div>
                  <label htmlFor="sm-account" className={fieldLabel}>Conexión de la plataforma</label>
                  <select id="sm-account" className={field} value={f.account_id} onChange={(e) => set("account_id", e.target.value)}>
                    <option value="">Ninguna: usar el precio estimado</option>
                    {platformAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}{a.environment === "sandbox" ? " (pruebas)" : ""}</option>)}
                  </select>
                  <p className="mt-1 text-xs text-gray-500">
                    Las tiendas con contrato propio lo eligen en su ficha. <Link to="/admin/carriers" className="underline">Administrar empresas de envío</Link>
                  </p>
                </div>
                <div>
                  <label htmlFor="sm-service" className={fieldLabel}>Código de servicio (opcional)</label>
                  <input id="sm-service" className={field} value={f.service_code} onChange={(e) => set("service_code", e.target.value)} />
                </div>
                {num("markup_percent", "Margen sobre la cotización (%)", { min: 0, step: "0.01" })}
                {num("markup_fixed", "Margen fijo ($)", { min: 0, step: "1" })}
              </>
            )}
            {num("base_cost", provider?.requires_account ? "Precio estimado / de respaldo ($)" : "Precio ($)", { min: 0, step: "1" })}
            {num("round_to", "Redondear hacia arriba a múltiplos de ($, 0 = no)", { min: 0, step: "1" })}
            {num("free_shipping_threshold", "Envío gratis desde ($, vacío = nunca)", { min: 0, step: "1" })}
          </div>
          <label className="flex items-start gap-2 text-sm text-gray-200">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-primary-600" checked={f.zones_only} onChange={(e) => set("zones_only", e.target.checked)} />
            <span>
              Solo envía a las zonas configuradas
              <span className="block text-xs text-gray-500">Ej.: moto en el día solo para CABA y GBA. Las zonas se cargan en <Link to="/admin/shipping-zones" className="underline">Zonas de envío</Link>.</span>
            </span>
          </label>
          {provider?.requires_account && (
            <p className="text-xs text-gray-500">
              El precio estimado se usa cuando no hay conexión, cuando la tienda no tiene código postal de origen o si la empresa no responde.
              Los recargos por zona (Zonas de envío) se suman al estimado.
            </p>
          )}
        </fieldset>

        <div className="grid gap-3 sm:grid-cols-3">
          {num("estimated_days_min", "Días hábiles mín.", { min: 0 })}
          {num("estimated_days_max", "Días hábiles máx.", { min: 0 })}
          {num("sort_order", "Orden", {})}
        </div>
        <label className="flex items-center gap-2 text-sm text-gray-200">
          <input type="checkbox" className="h-4 w-4 accent-primary-600" checked={f.is_active} onChange={(e) => set("is_active", e.target.checked)} />
          Activo
        </label>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button type="submit" isLoading={save.isPending}>{method ? "Guardar cambios" : "Crear método"}</Button>
        </div>
      </form>
    </Modal>
  );
}

export default function ShippingMethodsPage() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<AdminShippingMethod | "new" | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "shipping-methods"],
    queryFn: () => adminApi.listShippingMethods({ per_page: 100 }).then((r) => r.data.items as AdminShippingMethod[]),
  });
  const { data: providers } = useQuery({
    queryKey: ["admin", "carriers", "catalog"],
    queryFn: () => carriersApi.catalog().then((r) => r.data),
  });

  const toggle = useMutation({
    mutationFn: (m: AdminShippingMethod) => adminApi.updateShippingMethod(m.id, { is_active: !m.is_active }),
    onSuccess: (_, m) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "shipping-methods"] });
      toast.success(m.is_active ? "Método desactivado" : "Método activado");
    },
  });

  return (
    <>
      <PageHeader
        title="Métodos de envío"
        description="Opciones que ve el cliente en el checkout. Cada una calcula su precio con la empresa de envíos o con un precio estimado."
        actions={<Button onClick={() => setEditing("new")}><Plus className="mr-1 h-4 w-4" aria-hidden="true" /> Nuevo método</Button>}
      />
      <div className={table.wrapper}>
        <table className={table.table}>
          <thead className={table.thead}>
            <tr>
              <th scope="col" className={table.th}>Método</th>
              <th scope="col" className={table.th}>Precio</th>
              <th scope="col" className={table.th}>Entrega</th>
              <th scope="col" className={table.thRight}>Estimado</th>
              <th scope="col" className={table.th}>Plazo</th>
              <th scope="col" className={table.th}>Estado</th>
              <th scope="col" className={table.th}><span className="sr-only">Acciones</span></th>
            </tr>
          </thead>
          <tbody className={table.tbody}>
            {isLoading && <TableSkeleton cols={7} />}
            {data?.length === 0 && <TableEmpty cols={7}>No hay métodos de envío.</TableEmpty>}
            {data?.map((m) => {
              const live = m.provider !== "flat_rate" && m.provider !== "store_pickup";
              return (
                <tr key={m.id} className={table.tr}>
                  <td className={table.td}>
                    <p className="font-medium text-white">{m.name}</p>
                    <p className="text-xs text-gray-400">{m.code}</p>
                  </td>
                  <td className={table.td}>
                    <p>{m.provider_label}</p>
                    {live && (
                      <p className={cn("text-xs", m.account_name ? "text-green-600 dark:text-green-400" : "text-amber-600 dark:text-amber-400")}>
                        {m.account_name ? `Cotiza con ${m.account_name}` : "Sin conexión: usa el estimado"}
                      </p>
                    )}
                  </td>
                  <td className={table.td}>{DELIVERY_LABELS[m.delivery_type]}</td>
                  <td className={table.tdNum}>{Number(m.base_cost) === 0 ? "Gratis" : formatMoney(m.base_cost)}</td>
                  <td className={cn(table.td, "whitespace-nowrap")}>{m.estimated_days_min}-{m.estimated_days_max} días</td>
                  <td className={table.td}><Badge tone={m.is_active ? "success" : "neutral"}>{m.is_active ? "Activo" : "Inactivo"}</Badge></td>
                  <td className={table.td}>
                    <div className="flex justify-end gap-1">
                      <button type="button" onClick={() => toggle.mutate(m)} className={cn(iconButton, m.is_active ? "hover:text-amber-500" : "hover:text-green-500")}
                        aria-label={m.is_active ? `Desactivar ${m.name}` : `Activar ${m.name}`} title={m.is_active ? "Desactivar" : "Activar"}>
                        <Power className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => setEditing(m)} className={cn(iconButton, "hover:text-primary-600")}
                        aria-label={`Editar ${m.name}`} title="Editar">
                        <Pencil className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {editing && providers && (
        <MethodForm method={editing === "new" ? null : editing} providers={providers} onClose={() => setEditing(null)} />
      )}
    </>
  );
}
