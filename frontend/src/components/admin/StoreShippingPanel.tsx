import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Truck } from "lucide-react";
import { adminApi } from "@/api/admin";
import Button from "@/components/ui/Button";
import { field } from "@/components/admin/styles";
import { DELIVERY_LABELS } from "@/utils/shipping";
import { cn } from "@/utils/cn";

type Row = { enabled: boolean; account_id: string };

/** Which shipping methods this store works with, and with whose contract. */
export default function StoreShippingPanel({ storeId }: { storeId: string }) {
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: ["admin", "stores", storeId, "shipping"],
    queryFn: () => adminApi.getStoreShipping(storeId).then((r) => r.data),
  });
  const [rows, setRows] = useState<Record<string, Row>>({});
  const [initial, setInitial] = useState("");

  useEffect(() => {
    if (!data) return;
    const next = Object.fromEntries(data.methods.map((m) => [m.shipping_method_id, { enabled: m.enabled, account_id: m.account_id ?? "" }]));
    setRows(next);
    setInitial(JSON.stringify(next));
  }, [data]);

  const dirty = initial !== "" && JSON.stringify(rows) !== initial;
  const save = useMutation({
    mutationFn: () => adminApi.setStoreShipping(storeId, Object.entries(rows)
      .filter(([, r]) => r.enabled)
      .map(([id, r]) => ({ shipping_method_id: id, account_id: r.account_id || null }))),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "stores", storeId, "shipping"] });
      toast.success("Envíos de la tienda guardados");
    },
    onError: () => toast.error("No se pudieron guardar los envíos"),
  });

  if (!data) return <div className="h-40 animate-pulse rounded-2xl bg-surface-700" />;
  const enabledCount = Object.values(rows).filter((r) => r.enabled).length;

  return (
    <section className="rounded-2xl border border-surface-600 bg-surface-800 p-6" aria-labelledby="store-shipping-title">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
        <h2 id="store-shipping-title" className="flex items-center gap-2 text-lg font-semibold text-white">
          <Truck className="h-5 w-5 text-primary-600" aria-hidden="true" /> Métodos de envío de la tienda
        </h2>
        <Button type="button" size="sm" onClick={() => save.mutate()} isLoading={save.isPending} disabled={!dirty}>
          Guardar envíos
        </Button>
      </div>
      <p className="mb-4 text-sm text-gray-400">
        En el checkout, los productos de esta tienda solo muestran los métodos marcados.
        {!data.configured && " Mientras no marques ninguno, se ofrecen todos los métodos activos."}
      </p>
      <ul className="divide-y divide-surface-700 overflow-hidden rounded-xl border border-surface-600">
        {data.methods.map((m) => {
          const row = rows[m.shipping_method_id] ?? { enabled: false, account_id: "" };
          const own = data.accounts.filter((a) => a.provider === m.provider);
          const set = (patch: Partial<Row>) => setRows((r) => ({ ...r, [m.shipping_method_id]: { ...row, ...patch } }));
          return (
            <li key={m.shipping_method_id} className={cn("flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center", !row.enabled && "opacity-70")}>
              <label className="flex min-w-0 flex-1 items-center gap-3 text-sm">
                <input type="checkbox" className="h-4 w-4 accent-primary-600" checked={row.enabled} onChange={(e) => set({ enabled: e.target.checked })} />
                <span className="min-w-0">
                  <span className="block font-medium text-white">{m.name}</span>
                  <span className="block text-xs text-gray-400">{DELIVERY_LABELS[m.delivery_type]}</span>
                </span>
              </label>
              {own.length > 0 && row.enabled && (
                <select aria-label={`Contrato para ${m.name}`} className={cn(field, "sm:w-72")} value={row.account_id}
                  onChange={(e) => set({ account_id: e.target.value })}>
                  <option value="">{m.default_account_id ? "Contrato de la plataforma" : "Plataforma (precio estimado)"}</option>
                  {own.map((a) => (
                    <option key={a.id} value={a.id}>{a.store_id ? "Contrato propio: " : "Plataforma: "}{a.name}{a.environment === "sandbox" ? " (pruebas)" : ""}</option>
                  ))}
                </select>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-xs text-gray-500">
        {enabledCount} {enabledCount === 1 ? "método" : "métodos"} habilitados. Para cargar el contrato propio de la tienda con una empresa,
        creá la conexión en <Link to="/admin/carriers" className="underline">Empresas de envío</Link> eligiendo esta tienda.
      </p>
    </section>
  );
}
