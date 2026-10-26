import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { Building2, Home, Info, MapPin, Store, Truck } from "lucide-react";
import { shippingApi } from "@/api/shipping";
import { formatMoney } from "@/utils/orders";
import { daysLabel } from "@/utils/shipping";
import { cn } from "@/utils/cn";
import type { DeliveryType, ShippingBranch, ShippingGroup, ShippingOption, ShippingSelection } from "@/types";

export type SelectionInput = { quote_token: string; branch_token?: string | null };

const DELIVERY_ICON: Record<DeliveryType, typeof Home> = { home: Home, branch: Building2, store: Store };


function BranchPicker({ option, province, selected, onSelect }: {
  option: ShippingOption;
  province: string | null;
  selected: string | null;
  onSelect: (b: ShippingBranch) => void;
}) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["shipping", "branches", option.method_id, option.token.slice(-24), province],
    queryFn: () => shippingApi.branches(option.token, province).then((r) => r.data),
    staleTime: 10 * 60 * 1000,
  });
  if (isLoading) return <div className="mt-3 h-20 animate-pulse rounded-lg bg-surface-700" />;
  if (isError) return <p className="mt-3 text-sm text-red-500">No pudimos cargar las sucursales. Probá de nuevo o elegí envío a domicilio.</p>;
  if (!data?.length) return <p className="mt-3 text-sm text-gray-400">No hay sucursales disponibles cerca de tu código postal.</p>;
  return (
    <div className="mt-3">
      <label htmlFor={`branch-${option.method_id}`} className="mb-1 block text-xs font-semibold text-gray-400">Elegí la sucursal</label>
      <select
        id={`branch-${option.method_id}`}
        value={data.find((b) => b.id === selected)?.id ?? ""}
        onChange={(e) => { const b = data.find((x) => x.id === e.target.value); if (b) onSelect(b); }}
        className="w-full rounded-lg border border-surface-500 bg-surface-800 px-3 py-2 text-sm text-gray-200 focus:outline-none focus:ring-2 focus:ring-primary-500"
      >
        <option value="" disabled>Seleccioná una sucursal…</option>
        {data.map((b) => (
          <option key={b.id} value={b.id}>{b.name} — {b.address}{b.city ? `, ${b.city}` : ""}</option>
        ))}
      </select>
    </div>
  );
}

function GroupOptions({ group, showLabel, selection, province, onChoose }: {
  group: ShippingGroup;
  showLabel: boolean;
  selection: ShippingSelection | undefined;
  province: string | null;
  onChoose: (input: SelectionInput) => void;
}) {
  // Branch options need a second step: remember the option until a branch is picked
  const [pendingBranch, setPendingBranch] = useState<string | null>(null);
  const activeMethod = pendingBranch ?? selection?.method_id ?? null;

  return (
    <fieldset className={cn(showLabel && "rounded-lg border border-surface-600 p-4")}>
      {showLabel && (
        <legend className="px-1 text-sm font-semibold text-white">
          Envío de {group.label}
          <span className="ml-2 font-normal text-gray-400">
            · {group.items.reduce((n, i) => n + i.quantity, 0)} {group.items.length === 1 && group.items[0]!.quantity === 1 ? "producto" : "productos"}
          </span>
        </legend>
      )}
      {group.options.length === 0 ? (
        <p className="text-sm text-red-500">Esta tienda no tiene envíos disponibles a tu dirección.</p>
      ) : (
        <div className="space-y-2">
          {group.options.map((o) => {
            const Icon = DELIVERY_ICON[o.delivery_type];
            const active = activeMethod === o.method_id;
            const free = Number(o.price) === 0;
            return (
              <div key={o.method_id} className={cn("rounded-lg border p-3 transition",
                active ? "border-primary-600 bg-primary-900/30" : "border-surface-500 hover:border-gray-500")}>
                <label className="flex cursor-pointer items-center justify-between gap-3">
                  <span className="flex min-w-0 items-center gap-3">
                    <input
                      type="radio"
                      name={`shipping-${group.key}`}
                      checked={active}
                      onChange={() => {
                        if (o.needs_branch) setPendingBranch(o.method_id);
                        else { setPendingBranch(null); onChoose({ quote_token: o.token }); }
                      }}
                      className="accent-primary-600"
                    />
                    <Icon className="h-5 w-5 shrink-0 text-gray-400" aria-hidden="true" />
                    <span className="min-w-0">
                      <span className="block font-medium text-gray-200">{o.name}</span>
                      <span className="block text-sm text-gray-500">
                        {[daysLabel(o), o.pickup_address].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className={cn("block font-semibold", free ? "text-green-500" : "text-gray-200")}>
                      {free ? "Gratis" : formatMoney(o.price)}
                    </span>
                    {o.estimated && !free && (
                      <span className="block text-[11px] text-gray-500" title="Precio estimado: el costo final lo informa la empresa de envíos">
                        estimado
                      </span>
                    )}
                  </span>
                </label>
                {o.needs_branch && active && (
                  <BranchPicker
                    option={o}
                    province={province}
                    selected={selection?.method_id === o.method_id ? selection.branch?.id ?? null : null}
                    onSelect={(b) => onChoose({ quote_token: o.token, branch_token: b.token })}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}
    </fieldset>
  );
}

/**
 * Shipping step: one block per shipment (each store ships its own items, or
 * a single block when everything leaves from the warehouse). Prices come from
 * each method's calculator; the choice is sent as a signed quote token.
 */
export default function ShippingOptions({ addressId, cartKey, selections, onChoose, onGroups }: {
  addressId: string;
  /** changes whenever the cart changes, to re-quote */
  cartKey: string;
  selections: ShippingSelection[];
  onChoose: (entries: SelectionInput[]) => void;
  onGroups?: (groups: ShippingGroup[]) => void;
}) {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["shipping", "quote", addressId, cartKey],
    queryFn: () => shippingApi.quote({ address_id: addressId, use_cart: true }).then((r) => r.data),
    enabled: !!addressId,
    staleTime: 10 * 60 * 1000, // quote tokens last 30 min
  });

  useEffect(() => { if (data) onGroups?.(data.groups); }, [data, onGroups]);

  // Pre-select the cheapest option (without a branch step) for groups with nothing chosen
  const autoPicked = useRef<string | null>(null);
  useEffect(() => {
    if (!data) return;
    const signature = `${addressId}|${cartKey}`;
    if (autoPicked.current === signature) return;
    const entries = data.groups
      .filter((g) => !selections.some((s) => s.group_key === g.key && g.options.some((o) => o.method_id === s.method_id)))
      .map((g) => g.options.find((o) => !o.needs_branch))
      .filter((o): o is ShippingOption => !!o)
      .map((o) => ({ quote_token: o.token }));
    autoPicked.current = signature;
    if (entries.length) onChoose(entries);
  }, [data, addressId, cartKey, selections, onChoose]);

  if (!addressId) return <p className="text-sm text-gray-500">Elegí una dirección para ver las opciones de envío.</p>;
  if (isLoading) {
    return (
      <div className="space-y-2" aria-busy="true">
        {Array.from({ length: 2 }).map((_, i) => <div key={i} className="h-16 animate-pulse rounded-lg bg-surface-700" />)}
        <p className="flex items-center gap-2 text-sm text-gray-500"><Truck className="h-4 w-4" aria-hidden="true" /> Cotizando envíos…</p>
      </div>
    );
  }
  if (isError) {
    const msg = isAxiosError(error) && error.response?.status === 429 ? "Demasiadas cotizaciones seguidas. Esperá un momento." : "No pudimos cotizar el envío.";
    return <p className="text-sm text-red-500">{msg}</p>;
  }
  if (!data) return null;

  const several = data.groups.length > 1;
  return (
    <div className="space-y-4">
      {several && (
        <p className="flex items-start gap-2 rounded-lg bg-surface-700 p-3 text-sm text-gray-300">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" aria-hidden="true" />
          Tu compra tiene productos de {data.groups.length} tiendas: cada una despacha por separado.
        </p>
      )}
      {data.groups.map((g) => (
        <GroupOptions
          key={g.key}
          group={g}
          showLabel={several}
          selection={selections.find((s) => s.group_key === g.key)}
          province={data.destination.province}
          onChoose={(input) => onChoose([input])}
        />
      ))}
      <p className="flex items-center gap-1.5 text-xs text-gray-500">
        <MapPin className="h-3.5 w-3.5" aria-hidden="true" /> Precios para CP {data.destination.postal_code}
      </p>
    </div>
  );
}
