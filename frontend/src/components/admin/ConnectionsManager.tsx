import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import toast from "react-hot-toast";
import { CheckCircle2, CircleDashed, KeyRound, Pencil, Plus, Trash2, XCircle, Zap } from "lucide-react";
import { adminApi } from "@/api/admin";
import Button from "@/components/ui/Button";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { Badge, Modal, TableEmpty, TableSkeleton } from "@/components/admin/ui";
import { field, fieldLabel, iconButton, table } from "@/components/admin/styles";
import { formatOrderDate } from "@/utils/orders";
import { cn } from "@/utils/cn";
import type { ConfigFieldInfo, ConnectorInfo } from "@/types";

/** Fields every connection has, whatever its domain (carrier or payment gateway). */
export interface Connection {
  id: string;
  name: string;
  environment: "sandbox" | "production";
  store_id: string | null;
  store_name: string | null;
  settings: Record<string, string | boolean>;
  secrets: Record<string, string>;
  is_active: boolean;
  last_check_at: string | null;
  last_check_ok: boolean | null;
  last_error: string | null;
}

export interface ConnectionInput {
  name?: string;
  environment?: "sandbox" | "production";
  store_id?: string | null;
  is_active?: boolean;
  config?: Record<string, unknown>;
}

/**
 * Presentation-only manager for third-party connections. Each domain page
 * (carriers, payment gateways) plugs in its own API calls; this component
 * knows nothing about shipping or payments.
 */
export interface ConnectionsManagerProps<A extends Connection> {
  queryKey: string[];
  catalog: () => Promise<ConnectorInfo[]>;
  list: () => Promise<A[]>;
  /** providerKey: the carrier / gateway being connected */
  create: (providerKey: string, input: ConnectionInput) => Promise<unknown>;
  update: (id: string, input: ConnectionInput) => Promise<unknown>;
  remove: (id: string) => Promise<unknown>;
  test: (id: string) => Promise<A>;
  providerOf: (account: A) => string;
  /** offer "contrato propio de una tienda" */
  storeScoped?: boolean;
  newLabel: string;
  providerLabel: string;
  emptyText: string;
  inUseText: string;
}

function apiError(err: unknown, fallback: string, inUseText: string) {
  if (isAxiosError(err) && err.response?.status === 422) {
    const details = err.response.data?.details as Record<string, string[]> | undefined;
    const keys = details ? Object.keys(details) : [];
    return keys.length ? `Revisá: ${keys.join(", ")}` : fallback;
  }
  if (isAxiosError(err) && err.response?.status === 409) return inUseText;
  return fallback;
}

function ConfigInput({ f, value, masked, onChange }: {
  f: ConfigFieldInfo;
  value: unknown;
  masked?: string;
  onChange: (v: unknown) => void;
}) {
  const id = `cfg-${f.key}`;
  const label = (
    <label htmlFor={id} className={fieldLabel}>
      {f.label}{f.required && <span className="text-red-500"> *</span>}
    </label>
  );
  const help = f.help && <p className="mt-1 text-xs text-gray-500">{f.help}</p>;

  if (f.type === "boolean") {
    return (
      <label className="flex items-start gap-2 text-sm text-gray-200">
        <input id={id} type="checkbox" className="mt-0.5 h-4 w-4 accent-primary-600" checked={!!value} onChange={(e) => onChange(e.target.checked)} />
        <span>{f.label}{help}</span>
      </label>
    );
  }
  if (f.type === "select") {
    return (
      <div>{label}
        <select id={id} className={field} value={String(value ?? "")} onChange={(e) => onChange(e.target.value)}>
          <option value="">—</option>
          {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>{help}
      </div>
    );
  }
  if (f.type === "textarea") {
    return (
      <div>{label}
        <textarea id={id} rows={3} className={cn(field, "h-auto py-2")} value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} />{help}
      </div>
    );
  }
  return (
    <div>{label}
      <input
        id={id}
        type={f.secret ? "password" : f.type === "number" ? "number" : f.type === "url" ? "url" : "text"}
        autoComplete={f.secret ? "new-password" : "off"}
        className={field}
        value={String(value ?? "")}
        placeholder={f.secret && masked ? `${masked} (sin cambios)` : f.placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
      {f.secret && <p className="mt-1 flex items-center gap-1 text-xs text-gray-500"><KeyRound className="h-3 w-3" aria-hidden="true" /> Se guarda cifrado y nunca se vuelve a mostrar.</p>}
      {help}
    </div>
  );
}

function AccountForm<A extends Connection>({ props, connectors, account, onClose }: {
  props: ConnectionsManagerProps<A>;
  connectors: ConnectorInfo[];
  account: A | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const connectable = connectors.filter((p) => p.requires_account);
  const [providerKey, setProviderKey] = useState(account ? props.providerOf(account) : connectable[0]?.key ?? "");
  const [name, setName] = useState(account?.name ?? "");
  const [environment, setEnvironment] = useState<"sandbox" | "production">(account?.environment ?? "sandbox");
  const [storeId, setStoreId] = useState<string>(account?.store_id ?? "");
  // Secrets start empty: blank = keep the stored value
  const [config, setConfig] = useState<Record<string, unknown>>(account ? { ...account.settings } : {});
  const connector = connectable.find((p) => p.key === providerKey);

  const { data: stores } = useQuery({
    queryKey: ["admin", "stores", "all"],
    queryFn: () => adminApi.listStores({ per_page: 100 }).then((r) => r.data.items as { id: string; name: string }[]),
    enabled: !!props.storeScoped,
  });

  const save = useMutation({
    mutationFn: () => {
      const input: ConnectionInput = { name: name.trim(), environment, store_id: storeId || null, config };
      return account ? props.update(account.id, input) : props.create(providerKey, input);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: props.queryKey });
      toast.success(account ? "Conexión actualizada" : "Conexión creada. Probala para verificar las credenciales.");
      onClose();
    },
    onError: (err) => toast.error(apiError(err, "No se pudo guardar la conexión", props.inUseText)),
  });

  return (
    <Modal title={account ? `Editar ${account.name}` : props.newLabel} description={connector?.description} onClose={onClose} size="lg">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (name.trim()) save.mutate(); }}>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="acc-provider" className={fieldLabel}>{props.providerLabel}</label>
            <select id="acc-provider" className={field} value={providerKey} disabled={!!account}
              onChange={(e) => { setProviderKey(e.target.value); setConfig({}); }}>
              {connectable.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="acc-name" className={fieldLabel}>Nombre <span className="text-red-500">*</span></label>
            <input id="acc-name" className={field} required maxLength={120} value={name} placeholder={`${connector?.label ?? ""} PetShop`}
              onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label htmlFor="acc-env" className={fieldLabel}>Entorno</label>
            <select id="acc-env" className={field} value={environment} onChange={(e) => setEnvironment(e.target.value as "sandbox" | "production")}>
              <option value="sandbox">Pruebas (sandbox)</option>
              <option value="production">Producción</option>
            </select>
          </div>
          {props.storeScoped && (
            <div>
              <label htmlFor="acc-store" className={fieldLabel}>¿De quién es la cuenta?</label>
              <select id="acc-store" className={field} value={storeId} onChange={(e) => setStoreId(e.target.value)}>
                <option value="">Plataforma (la usan todas las tiendas)</option>
                {stores?.map((s) => <option key={s.id} value={s.id}>Contrato propio de {s.name}</option>)}
              </select>
            </div>
          )}
        </div>

        {connector && connector.fields.length > 0 && (
          <fieldset className="space-y-3 rounded-xl border border-surface-600 p-4">
            <legend className="px-1 text-sm font-semibold text-white">Credenciales y configuración de {connector.label}</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {connector.fields.map((f) => (
                <div key={f.key} className={cn(f.type === "textarea" && "sm:col-span-2")}>
                  <ConfigInput f={f} value={config[f.key]} masked={account?.secrets[f.key]}
                    onChange={(v) => setConfig((c) => ({ ...c, [f.key]: v }))} />
                </div>
              ))}
            </div>
          </fieldset>
        )}

        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button type="submit" isLoading={save.isPending} disabled={!name.trim() || !connector}>{account ? "Guardar cambios" : "Crear conexión"}</Button>
        </div>
      </form>
    </Modal>
  );
}

function StatusCell({ a }: { a: Connection }) {
  if (a.last_check_ok == null) {
    return <span className="inline-flex items-center gap-1 text-xs text-gray-400"><CircleDashed className="h-4 w-4" aria-hidden="true" /> Sin probar</span>;
  }
  return a.last_check_ok ? (
    <span className="inline-flex items-center gap-1 text-xs text-green-600 dark:text-green-400">
      <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> OK · {a.last_check_at && formatOrderDate(a.last_check_at)}
    </span>
  ) : (
    <span className="inline-flex items-start gap-1 text-xs text-red-600 dark:text-red-400" title={a.last_error ?? ""}>
      <XCircle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" /> <span className="line-clamp-2 max-w-[16rem]">{a.last_error}</span>
    </span>
  );
}

export default function ConnectionsManager<A extends Connection>(props: ConnectionsManagerProps<A>) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<A | "new" | null>(null);
  const [deleting, setDeleting] = useState<A | null>(null);

  const { data: connectors } = useQuery({ queryKey: [...props.queryKey, "catalog"], queryFn: props.catalog });
  const { data: accounts, isLoading } = useQuery({ queryKey: [...props.queryKey, "accounts"], queryFn: props.list });

  const refresh = () => queryClient.invalidateQueries({ queryKey: props.queryKey });
  const test = useMutation({
    mutationFn: props.test,
    onSuccess: (res) => {
      refresh();
      if (res.last_check_ok) toast.success("Conexión verificada");
      else toast.error(`La conexión falló: ${res.last_error ?? "error desconocido"}`);
    },
    onError: () => toast.error("No se pudo probar la conexión"),
  });
  const toggle = useMutation({ mutationFn: (a: A) => props.update(a.id, { is_active: !a.is_active }), onSuccess: refresh });
  const remove = useMutation({
    mutationFn: (id: string) => props.remove(id),
    onSuccess: () => { refresh(); setDeleting(null); toast.success("Conexión eliminada"); },
    onError: (err) => { setDeleting(null); toast.error(apiError(err, "No se pudo eliminar", props.inUseText)); },
  });

  const labelOf = (key: string) => connectors?.find((p) => p.key === key)?.label ?? key;
  const canCreate = (connectors ?? []).some((p) => p.requires_account);

  return (
    <>
      {canCreate && (
        <div className="mb-4 flex justify-end">
          <Button onClick={() => setEditing("new")}><Plus className="mr-1 h-4 w-4" aria-hidden="true" /> {props.newLabel}</Button>
        </div>
      )}
      <div className={table.wrapper}>
        <table className={table.table}>
          <thead className={table.thead}>
            <tr>
              <th scope="col" className={table.th}>Conexión</th>
              {props.storeScoped && <th scope="col" className={table.th}>De quién</th>}
              <th scope="col" className={table.th}>Entorno</th>
              <th scope="col" className={table.th}>Última prueba</th>
              <th scope="col" className={table.th}>Estado</th>
              <th scope="col" className={table.th}><span className="sr-only">Acciones</span></th>
            </tr>
          </thead>
          <tbody className={table.tbody}>
            {isLoading && <TableSkeleton cols={props.storeScoped ? 6 : 5} />}
            {accounts?.length === 0 && <TableEmpty cols={props.storeScoped ? 6 : 5}>{props.emptyText}</TableEmpty>}
            {accounts?.map((a) => (
              <tr key={a.id} className={table.tr}>
                <td className={table.td}>
                  <p className="font-medium text-white">{a.name}</p>
                  <p className="text-xs text-gray-400">{labelOf(props.providerOf(a))}</p>
                </td>
                {props.storeScoped && <td className={table.td}>{a.store_name ? `Contrato de ${a.store_name}` : "Plataforma"}</td>}
                <td className={table.td}>
                  <Badge tone={a.environment === "production" ? "success" : "warning"}>
                    {a.environment === "production" ? "Producción" : "Pruebas"}
                  </Badge>
                </td>
                <td className={table.td}><StatusCell a={a} /></td>
                <td className={table.td}>
                  <button type="button" onClick={() => toggle.mutate(a)} title={a.is_active ? "Desactivar" : "Activar"}>
                    <Badge tone={a.is_active ? "success" : "neutral"}>{a.is_active ? "Activa" : "Inactiva"}</Badge>
                  </button>
                </td>
                <td className={table.td}>
                  <div className="flex justify-end gap-1">
                    <button type="button" onClick={() => test.mutate(a.id)} disabled={test.isPending}
                      className={cn(iconButton, "hover:text-amber-500")} aria-label={`Probar ${a.name}`} title="Probar conexión">
                      <Zap className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => setEditing(a)} className={cn(iconButton, "hover:text-primary-600")}
                      aria-label={`Editar ${a.name}`} title="Editar">
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => setDeleting(a)} className={cn(iconButton, "hover:text-red-500")}
                      aria-label={`Eliminar ${a.name}`} title="Eliminar">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing && connectors && (
        <AccountForm props={props} connectors={connectors} account={editing === "new" ? null : editing} onClose={() => setEditing(null)} />
      )}
      {deleting && (
        <ConfirmDialog title="Eliminar conexión" confirmLabel="Eliminar" danger isLoading={remove.isPending}
          onClose={() => setDeleting(null)} onConfirm={() => remove.mutate(deleting.id)}>
          Se borran las credenciales de {deleting.name}. Si está en uso, no se puede eliminar: desactivala.
        </ConfirmDialog>
      )}
    </>
  );
}
