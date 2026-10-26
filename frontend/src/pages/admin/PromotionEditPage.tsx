import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import toast from "react-hot-toast";
import { Copy, Plus, Trash2 } from "lucide-react";
import { promotionsAdminApi } from "@/api/promotions";
import { productsApi } from "@/api/products";
import { adminApi } from "@/api/admin";
import Button from "@/components/ui/Button";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { Badge, PageHeader, Panel } from "@/components/admin/ui";
import { field, fieldLabel, iconButton, table } from "@/components/admin/styles";
import { KIND_LABELS, promoHeadline } from "@/utils/promotions";
import { PET_TYPES, clinicWallTimeToISO } from "@/utils/appointments";
import { formatMoney, formatOrderDate } from "@/utils/orders";
import { cn } from "@/utils/cn";
import type { AdminPromotion, PromotionKind, PromotionScope } from "@/types";

/** ISO instant -> "YYYY-MM-DDTHH:mm" in the clinic/store time zone (for datetime-local inputs). */
function toWall(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const g = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${g("year")}-${g("month")}-${g("day")}T${g("hour")}:${g("minute")}`;
}

interface FormState {
  name: string;
  description: string;
  discount_type: PromotionKind;
  discount_value: string;
  buy_quantity: string;
  pay_quantity: string;
  tiers: { min_quantity: string; percent: string }[];
  same_product_only: boolean;
  applies_to: PromotionScope;
  target_ids: string[];
  min_purchase: string;
  min_quantity: string;
  max_discount: string;
  first_purchase_only: boolean;
  start: string;
  end: string;
  is_active: boolean;
  requires_coupon: boolean;
  stackable: boolean;
  priority: string;
  usage_limit: string;
  per_user_limit: string;
}

function emptyForm(): FormState {
  const now = new Date();
  const later = new Date(now.getTime() + 30 * 86400000);
  return {
    name: "", description: "", discount_type: "percentage", discount_value: "10", buy_quantity: "3", pay_quantity: "2",
    tiers: [{ min_quantity: "3", percent: "10" }], same_product_only: false, applies_to: "all", target_ids: [],
    min_purchase: "0", min_quantity: "0", max_discount: "", first_purchase_only: false,
    start: toWall(now.toISOString()), end: toWall(later.toISOString()), is_active: true,
    requires_coupon: false, stackable: false, priority: "0", usage_limit: "0", per_user_limit: "0",
  };
}

function fromPromotion(p: AdminPromotion): FormState {
  return {
    name: p.name, description: p.description ?? "", discount_type: p.discount_type, discount_value: String(Number(p.discount_value)),
    buy_quantity: String(p.buy_quantity ?? (p.discount_type === "nth_unit" ? 2 : 3)), pay_quantity: String(p.pay_quantity ?? 2),
    tiers: (p.tiers?.length ? p.tiers : [{ min_quantity: 3, percent: 10 }]).map((t) => ({ min_quantity: String(t.min_quantity), percent: String(t.percent) })),
    same_product_only: p.same_product_only, applies_to: p.applies_to, target_ids: p.target_ids ?? [],
    min_purchase: String(Number(p.min_purchase)), min_quantity: String(p.min_quantity), max_discount: p.max_discount ? String(Number(p.max_discount)) : "",
    first_purchase_only: p.first_purchase_only, start: toWall(p.start_date), end: toWall(p.end_date), is_active: p.is_active,
    requires_coupon: p.requires_coupon, stackable: p.stackable, priority: String(p.priority),
    usage_limit: String(p.usage_limit), per_user_limit: String(p.per_user_limit),
  };
}

function toPayload(f: FormState) {
  const kind = f.discount_type;
  return {
    name: f.name.trim(),
    description: f.description.trim() || null,
    discount_type: kind,
    discount_value: ["percentage", "fixed", "nth_unit"].includes(kind) ? f.discount_value : "0",
    buy_quantity: ["buy_x_pay_y", "nth_unit"].includes(kind) ? Number(f.buy_quantity) : null,
    pay_quantity: kind === "buy_x_pay_y" ? Number(f.pay_quantity) : null,
    tiers: kind === "volume" ? f.tiers.map((t) => ({ min_quantity: Number(t.min_quantity), percent: Number(t.percent) })) : [],
    same_product_only: f.same_product_only,
    applies_to: f.applies_to,
    target_ids: f.applies_to === "all" ? [] : f.target_ids,
    min_purchase: f.min_purchase || "0",
    min_quantity: Number(f.min_quantity || 0),
    max_discount: f.max_discount || null,
    first_purchase_only: f.first_purchase_only,
    start_date: clinicWallTimeToISO(f.start),
    end_date: clinicWallTimeToISO(f.end),
    is_active: f.is_active,
    requires_coupon: f.requires_coupon,
    stackable: f.stackable,
    priority: Number(f.priority || 0),
    usage_limit: Number(f.usage_limit || 0),
    per_user_limit: Number(f.per_user_limit || 0),
  };
}

const FIELD_NAMES: Record<string, string> = {
  name: "Nombre", discount_value: "Valor", pay_quantity: "Cantidades", buy_quantity: "Cantidades", tiers: "Escalones",
  target_ids: "Alcance", end_date: "Vigencia", min_purchase: "Compra mínima",
};

function apiError(err: unknown): string {
  if (!isAxiosError(err)) return "No se pudo guardar";
  const details = err.response?.data?.details;
  if (err.response?.status === 422 && details) {
    const [key, msgs] = Object.entries(details)[0] as [string, unknown];
    const msg = Array.isArray(msgs) ? String(msgs[0]) : JSON.stringify(msgs);
    return `${FIELD_NAMES[key] ?? key}: ${msg}`;
  }
  if (err.response?.status === 409) return "Ese código de cupón ya existe";
  return "No se pudo guardar";
}

function Check({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-start gap-3 text-sm">
      <input type="checkbox" className="mt-0.5 h-4 w-4 accent-primary-600" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        <span className="font-medium text-gray-200">{label}</span>
        {hint && <span className="block text-xs text-gray-400">{hint}</span>}
      </span>
    </label>
  );
}

function CouponsPanel({ promotionId }: { promotionId: string }) {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<"code" | "bulk" | "personal">("code");
  const [form, setForm] = useState({ code: "", quantity: "10", prefix: "", user_email: "", usage_limit: "0", per_user_limit: "1", is_public: true, expires: "" });
  const [deleting, setDeleting] = useState<string | null>(null);

  const { data } = useQuery({
    queryKey: ["admin", "promotions", promotionId, "coupons"],
    queryFn: () => promotionsAdminApi.coupons(promotionId).then((r) => r.data),
  });
  // Only the coupon list and the promotions table: refetching the promotion itself
  // would be pointless here and the edit form never reloads from it anyway.
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["admin", "promotions", promotionId, "coupons"] });
    queryClient.invalidateQueries({ queryKey: ["admin", "promotions"], exact: false, predicate: (q) => q.queryKey[2] !== promotionId });
  };

  const create = useMutation({
    mutationFn: () =>
      promotionsAdminApi.createCoupons(promotionId, {
        code: mode === "code" ? form.code.trim() || null : null,
        quantity: mode === "bulk" ? Number(form.quantity) : 1,
        prefix: mode === "bulk" ? form.prefix.trim() : "",
        user_email: mode === "personal" ? form.user_email.trim() : null,
        usage_limit: Number(form.usage_limit || 0),
        per_user_limit: Number(form.per_user_limit || 0),
        is_public: mode === "code" && form.is_public,
        expires_at: form.expires ? clinicWallTimeToISO(form.expires) : null,
      }),
    onSuccess: (res) => {
      refresh();
      toast.success(res.data.length > 1 ? `${res.data.length} cupones creados` : `Cupón ${res.data[0]?.code} creado`);
      setForm((f) => ({ ...f, code: "", user_email: "" }));
    },
    onError: (err) => toast.error(isAxiosError(err) && err.response?.status === 404 ? "No existe un usuario con ese email" : apiError(err)),
  });

  const toggle = useMutation({
    mutationFn: ({ id, is_active }: { id: string; is_active: boolean }) => promotionsAdminApi.updateCoupon(id, { is_active }),
    onSuccess: refresh,
    onError: () => toast.error("No se pudo actualizar el cupón"),
  });

  const remove = useMutation({
    mutationFn: (id: string) => promotionsAdminApi.deleteCoupon(id),
    onSuccess: () => { refresh(); setDeleting(null); toast.success("Cupón eliminado"); },
    onError: () => { setDeleting(null); toast.error("El cupón ya se usó: desactivalo en lugar de eliminarlo"); },
  });

  const copyAll = async () => {
    const codes = (data?.items ?? []).map((c) => c.code).join("\n");
    await navigator.clipboard.writeText(codes);
    toast.success("Códigos copiados");
  };

  return (
    <Panel
      title="Cupones"
      description="Con al menos un cupón, la promoción solo se aplica ingresando un código."
      actions={data && data.items.length > 1 ? (
        <Button type="button" size="sm" variant="ghost" onClick={copyAll}><Copy className="mr-1 h-4 w-4" aria-hidden="true" /> Copiar códigos</Button>
      ) : undefined}
    >
      <div className="mb-4 flex flex-wrap gap-1 rounded-xl border border-surface-600 p-1" role="group" aria-label="Tipo de cupón">
        {([["code", "Código"], ["bulk", "Lote de códigos únicos"], ["personal", "Cupón personal"]] as const).map(([v, l]) => (
          <button key={v} type="button" onClick={() => setMode(v)} aria-pressed={mode === v}
            className={cn("rounded-lg px-3 py-1.5 text-sm font-medium transition", mode === v ? "bg-primary-600 text-on-primary" : "text-gray-400 hover:text-white")}>
            {l}
          </button>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {mode === "code" && (
          <div className="sm:col-span-2">
            <label className={fieldLabel} htmlFor="c-code">Código (vacío = se genera)</label>
            <input id="c-code" className={cn(field, "font-mono uppercase")} value={form.code} maxLength={50} placeholder="BIENVENIDA10"
              onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} />
          </div>
        )}
        {mode === "bulk" && (
          <>
            <div>
              <label className={fieldLabel} htmlFor="c-qty">Cantidad</label>
              <input id="c-qty" type="number" min={1} max={500} className={field} value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
            </div>
            <div>
              <label className={fieldLabel} htmlFor="c-prefix">Prefijo (opcional)</label>
              <input id="c-prefix" className={cn(field, "font-mono uppercase")} maxLength={12} value={form.prefix} placeholder="VIP"
                onChange={(e) => setForm({ ...form, prefix: e.target.value.replace(/[^A-Za-z0-9]/g, "").toUpperCase() })} />
            </div>
          </>
        )}
        {mode === "personal" && (
          <div className="sm:col-span-2">
            <label className={fieldLabel} htmlFor="c-email">Email del cliente</label>
            <input id="c-email" type="email" className={field} value={form.user_email} placeholder="cliente@email.com"
              onChange={(e) => setForm({ ...form, user_email: e.target.value })} />
          </div>
        )}
        <div>
          <label className={fieldLabel} htmlFor="c-limit">Usos totales (0 = sin límite)</label>
          <input id="c-limit" type="number" min={0} className={field} value={form.usage_limit} onChange={(e) => setForm({ ...form, usage_limit: e.target.value })} />
        </div>
        <div>
          <label className={fieldLabel} htmlFor="c-user-limit">Usos por cliente</label>
          <input id="c-user-limit" type="number" min={0} className={field} value={form.per_user_limit} onChange={(e) => setForm({ ...form, per_user_limit: e.target.value })} />
        </div>
        <div>
          <label className={fieldLabel} htmlFor="c-exp">Vence (opcional)</label>
          <input id="c-exp" type="datetime-local" className={field} value={form.expires} onChange={(e) => setForm({ ...form, expires: e.target.value })} />
        </div>
        {mode === "code" && (
          <div className="flex items-end pb-2">
            <Check label="Mostrar en “Mis cupones”" checked={form.is_public} onChange={(v) => setForm({ ...form, is_public: v })} />
          </div>
        )}
      </div>
      <div className="mt-4 flex justify-end">
        <Button type="button" onClick={() => create.mutate()} isLoading={create.isPending}
          disabled={(mode === "personal" && !form.user_email) || (mode === "bulk" && !(Number(form.quantity) > 0))}>
          <Plus className="mr-1 h-4 w-4" aria-hidden="true" /> {mode === "bulk" ? "Generar cupones" : "Crear cupón"}
        </Button>
      </div>

      <div className={cn(table.wrapper, "mt-5")}>
        <table className={table.table}>
          <thead className={table.thead}>
            <tr>
              <th scope="col" className={table.th}>Código</th>
              <th scope="col" className={table.th}>Visibilidad</th>
              <th scope="col" className={table.thRight}>Usos</th>
              <th scope="col" className={table.th}>Vence</th>
              <th scope="col" className={table.th}>Estado</th>
              <th scope="col" className={table.th}><span className="sr-only">Acciones</span></th>
            </tr>
          </thead>
          <tbody className={table.tbody}>
            {data?.items.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-sm text-gray-400">Sin cupones: la promoción se aplica sola a quien cumpla las condiciones.</td></tr>
            )}
            {data?.items.map((c) => (
              <tr key={c.id} className={table.tr}>
                <td className={cn(table.td, "font-mono font-semibold text-white")}>{c.code}</td>
                <td className={table.td}>
                  {c.user_email ? <span className="text-xs">Personal · {c.user_email}</span> : c.is_public ? "Pública" : "Privada"}
                </td>
                <td className={table.tdNum}>{c.times_used}{c.usage_limit > 0 && <span className="text-gray-400"> / {c.usage_limit}</span>}</td>
                <td className={cn(table.td, "whitespace-nowrap tabular-nums")}>{c.expires_at ? formatOrderDate(c.expires_at) : "—"}</td>
                <td className={table.td}>
                  <button type="button" onClick={() => toggle.mutate({ id: c.id, is_active: !c.is_active })} title={c.is_active ? "Desactivar" : "Activar"}>
                    <Badge tone={c.is_active ? "success" : "neutral"}>{c.is_active ? "Activo" : "Inactivo"}</Badge>
                  </button>
                </td>
                <td className={table.td}>
                  <div className="flex justify-end">
                    <button type="button" onClick={() => setDeleting(c.id)} disabled={c.times_used > 0} aria-label={`Eliminar ${c.code}`}
                      title={c.times_used > 0 ? "Ya se usó: desactivalo" : "Eliminar"} className={cn(iconButton, "hover:text-red-500")}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {deleting && (
        <ConfirmDialog title="Eliminar cupón" confirmLabel="Eliminar" danger isLoading={remove.isPending}
          onClose={() => setDeleting(null)} onConfirm={() => remove.mutate(deleting)}>
          El código deja de existir y nadie más va a poder usarlo.
        </ConfirmDialog>
      )}
    </Panel>
  );
}

export default function PromotionEditPage() {
  const { id = "new" } = useParams();
  const isNew = id === "new";
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<FormState>(emptyForm);
  // Last persisted state: changes are only sent when the admin presses "Guardar".
  const [saved, setSaved] = useState<FormState | null>(null);
  const [productSearch, setProductSearch] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }));

  const { data: promo, isLoading } = useQuery({
    queryKey: ["admin", "promotions", id],
    queryFn: () => promotionsAdminApi.get(id).then((r) => r.data),
    enabled: !isNew,
  });
  // Load the form once per promotion; later refetches must not clobber unsaved edits.
  const [loadedId, setLoadedId] = useState<string | null>(null);
  useEffect(() => {
    if (promo && promo.id !== loadedId) {
      const f = fromPromotion(promo);
      setForm(f);
      setSaved(f);
      setLoadedId(promo.id);
    }
  }, [promo, loadedId]);

  const dirty = isNew || (saved !== null && JSON.stringify(form) !== JSON.stringify(saved));

  // Warn before closing/reloading the tab with unsaved changes.
  useEffect(() => {
    if (!dirty || isNew) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty, isNew]);

  const { data: categories } = useQuery({ queryKey: ["categories"], queryFn: () => productsApi.listCategories().then((r) => r.data) });
  const { data: stores } = useQuery({ queryKey: ["admin", "stores", "all"], queryFn: () => adminApi.listStores({ per_page: 100 }).then((r) => r.data.items as { id: string; name: string }[]) });
  const { data: products } = useQuery({
    queryKey: ["admin", "products", "picker", productSearch],
    queryFn: () => adminApi.listProducts({ per_page: 50, search: productSearch || undefined }).then((r) => r.data.items as { id: string; name: string }[]),
    enabled: form.applies_to === "products",
  });

  const options = useMemo(() => {
    switch (form.applies_to) {
      case "categories": return (categories ?? []).map((c) => ({ id: c.id, name: c.name }));
      case "stores": return stores ?? [];
      case "products": return products ?? [];
      case "pet_types": return PET_TYPES.map((p) => ({ id: p.value, name: p.label }));
      default: return [];
    }
  }, [form.applies_to, categories, stores, products]);

  const save = useMutation({
    mutationFn: () => (isNew ? promotionsAdminApi.create(toPayload(form)) : promotionsAdminApi.update(id, toPayload(form))),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "promotions"] });
      toast.success(isNew ? "Promoción creada" : "Cambios guardados");
      if (isNew) {
        navigate(`/admin/promotions/${res.data.id}`, { replace: true });
      } else {
        const f = fromPromotion(res.data);
        setForm(f);
        setSaved(f);
      }
    },
    onError: (err) => toast.error(apiError(err)),
  });

  const remove = useMutation({
    mutationFn: () => promotionsAdminApi.remove(id),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["admin", "promotions"] }); toast.success("Promoción eliminada"); navigate("/admin/promotions"); },
    onError: () => { setConfirmDelete(false); toast.error("Ya se usó en pedidos: desactivala en lugar de eliminarla"); },
  });

  if (!isNew && isLoading) return <div className="h-96 animate-pulse rounded-2xl bg-surface-700" />;

  const kind = form.discount_type;
  const preview = promoHeadline({
    kind, discount_value: form.discount_value, buy_quantity: Number(form.buy_quantity), pay_quantity: Number(form.pay_quantity),
    tiers: form.tiers.map((t) => ({ min_quantity: Number(t.min_quantity), percent: Number(t.percent) })),
  });

  return (
    <div className="max-w-5xl">
      <PageHeader
        back={{ to: "/admin/promotions", label: "Promociones" }}
        title={isNew ? "Nueva promoción" : form.name || "Promoción"}
        description={promo ? `${promo.stats.redemptions} usos · ${formatMoney(promo.stats.total_discount)} descontados` : "Configurá el tipo de descuento, a qué aplica y sus condiciones."}
        actions={
          <div className="flex items-center gap-2">
            {!isNew && dirty && (
              <Button type="button" variant="ghost" onClick={() => saved && setForm(saved)} disabled={save.isPending}>Descartar</Button>
            )}
            <Button type="button" onClick={() => save.mutate()} isLoading={save.isPending} disabled={!form.name.trim() || !dirty}>
              {isNew ? "Crear promoción" : "Guardar cambios"}
            </Button>
          </div>
        }
      />

      {/* Plain layout, not a <form>: nothing is persisted until "Guardar" is pressed. */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Panel title="Descuento">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className={fieldLabel} htmlFor="p-name">Nombre</label>
                <input id="p-name" className={field} maxLength={200} value={form.name} placeholder="3x2 en juguetes" onChange={(e) => set("name", e.target.value)} />
              </div>
              <div className="sm:col-span-2">
                <label className={fieldLabel} htmlFor="p-desc">Descripción para el cliente (opcional)</label>
                <input id="p-desc" className={field} maxLength={300} value={form.description} onChange={(e) => set("description", e.target.value)} />
              </div>
              <div className="sm:col-span-2">
                <label className={fieldLabel} htmlFor="p-kind">Tipo</label>
                <select id="p-kind" className={field} value={kind} onChange={(e) => set("discount_type", e.target.value as PromotionKind)}>
                  {Object.entries(KIND_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>
              </div>

              {(kind === "percentage" || kind === "fixed") && (
                <div>
                  <label className={fieldLabel} htmlFor="p-value">{kind === "percentage" ? "Porcentaje (%)" : "Monto ($)"}</label>
                  <input id="p-value" type="number" min={0} step="0.01" className={field} value={form.discount_value} onChange={(e) => set("discount_value", e.target.value)} />
                </div>
              )}
              {kind === "buy_x_pay_y" && (
                <>
                  <div>
                    <label className={fieldLabel} htmlFor="p-buy">Llevá (unidades)</label>
                    <input id="p-buy" type="number" min={2} className={field} value={form.buy_quantity} onChange={(e) => set("buy_quantity", e.target.value)} />
                  </div>
                  <div>
                    <label className={fieldLabel} htmlFor="p-pay">Pagá (unidades)</label>
                    <input id="p-pay" type="number" min={1} className={field} value={form.pay_quantity} onChange={(e) => set("pay_quantity", e.target.value)} />
                  </div>
                </>
              )}
              {kind === "nth_unit" && (
                <>
                  <div>
                    <label className={fieldLabel} htmlFor="p-nth">Unidad con descuento (ej. 2 = segunda)</label>
                    <input id="p-nth" type="number" min={2} className={field} value={form.buy_quantity} onChange={(e) => set("buy_quantity", e.target.value)} />
                  </div>
                  <div>
                    <label className={fieldLabel} htmlFor="p-nthv">Descuento en esa unidad (%)</label>
                    <input id="p-nthv" type="number" min={1} max={100} className={field} value={form.discount_value} onChange={(e) => set("discount_value", e.target.value)} />
                  </div>
                </>
              )}
              {kind === "volume" && (
                <div className="space-y-2 sm:col-span-2">
                  <p className={fieldLabel}>Escalones (se aplica el mayor alcanzado)</p>
                  {form.tiers.map((t, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input aria-label="Unidades desde" type="number" min={2} className={cn(field, "w-28")} value={t.min_quantity}
                        onChange={(e) => set("tiers", form.tiers.map((x, j) => (j === i ? { ...x, min_quantity: e.target.value } : x)))} />
                      <span className="text-sm text-gray-400">o más unidades →</span>
                      <input aria-label="Porcentaje" type="number" min={1} max={100} className={cn(field, "w-24")} value={t.percent}
                        onChange={(e) => set("tiers", form.tiers.map((x, j) => (j === i ? { ...x, percent: e.target.value } : x)))} />
                      <span className="text-sm text-gray-400">% OFF</span>
                      <button type="button" aria-label="Quitar escalón" disabled={form.tiers.length === 1}
                        onClick={() => set("tiers", form.tiers.filter((_, j) => j !== i))} className={cn(iconButton, "hover:text-red-500")}>
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                  <Button type="button" size="sm" variant="ghost" onClick={() => set("tiers", [...form.tiers, { min_quantity: String(Number(form.tiers[form.tiers.length - 1]?.min_quantity ?? 3) + 3), percent: "15" }])}>
                    <Plus className="mr-1 h-4 w-4" aria-hidden="true" /> Agregar escalón
                  </Button>
                </div>
              )}
              {(kind === "buy_x_pay_y" || kind === "nth_unit") && (
                <div className="sm:col-span-2">
                  <Check label="Solo con unidades del mismo producto" hint="Si no, se pueden combinar productos distintos de la promoción."
                    checked={form.same_product_only} onChange={(v) => set("same_product_only", v)} />
                </div>
              )}
            </div>
          </Panel>

          <Panel title="Alcance" description="A qué productos se aplica el descuento.">
            <div className="flex flex-wrap gap-1 rounded-xl border border-surface-600 p-1" role="group" aria-label="Alcance">
              {([["all", "Toda la tienda"], ["categories", "Categorías"], ["products", "Productos"], ["pet_types", "Mascotas"], ["stores", "Tiendas"]] as const).map(([v, l]) => (
                <button key={v} type="button" aria-pressed={form.applies_to === v} onClick={() => setForm((f) => ({ ...f, applies_to: v, target_ids: [] }))}
                  className={cn("rounded-lg px-3 py-1.5 text-sm font-medium transition", form.applies_to === v ? "bg-primary-600 text-on-primary" : "text-gray-400 hover:text-white")}>
                  {l}
                </button>
              ))}
            </div>
            {form.applies_to === "products" && (
              <input type="search" aria-label="Buscar productos" placeholder="Buscar productos…" className={cn(field, "mt-3")} value={productSearch} onChange={(e) => setProductSearch(e.target.value)} />
            )}
            {form.applies_to !== "all" && (
              <div className="mt-3 grid max-h-64 gap-1 overflow-y-auto rounded-xl border border-surface-600 p-2 sm:grid-cols-2">
                {options.length === 0 && <p className="p-2 text-sm text-gray-400">No hay opciones para mostrar.</p>}
                {options.map((o) => (
                  <label key={o.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-gray-200 hover:bg-surface-700">
                    <input type="checkbox" className="h-4 w-4 accent-primary-600" checked={form.target_ids.includes(o.id)}
                      onChange={(e) => set("target_ids", e.target.checked ? [...form.target_ids, o.id] : form.target_ids.filter((x) => x !== o.id))} />
                    {o.name}
                  </label>
                ))}
              </div>
            )}
            {form.applies_to !== "all" && <p className="mt-2 text-xs text-gray-400">{form.target_ids.length} seleccionados</p>}
          </Panel>

          <Panel title="Condiciones">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className={fieldLabel} htmlFor="p-min">Compra mínima ($)</label>
                <input id="p-min" type="number" min={0} className={field} value={form.min_purchase} onChange={(e) => set("min_purchase", e.target.value)} />
              </div>
              <div>
                <label className={fieldLabel} htmlFor="p-minq">Unidades mínimas</label>
                <input id="p-minq" type="number" min={0} className={field} value={form.min_quantity} onChange={(e) => set("min_quantity", e.target.value)} />
              </div>
              <div>
                <label className={fieldLabel} htmlFor="p-max">Tope de descuento ($)</label>
                <input id="p-max" type="number" min={0} className={field} placeholder="Sin tope" value={form.max_discount} onChange={(e) => set("max_discount", e.target.value)} />
              </div>
              <div className="sm:col-span-3">
                <Check label="Solo primera compra" hint="Para clientes que todavía no tienen pedidos." checked={form.first_purchase_only} onChange={(v) => set("first_purchase_only", v)} />
              </div>
            </div>
          </Panel>

          {!isNew && <CouponsPanel promotionId={id} />}
        </div>

        <div className="space-y-6">
          <Panel title="Vista previa">
            <div className="rounded-xl bg-tint-mint p-4 text-center">
              <p className="font-display text-2xl font-bold text-primary-600">{preview}</p>
              <p className="mt-1 text-sm text-gray-300">{form.name || "Nombre de la promoción"}</p>
            </div>
          </Panel>

          <Panel title="Vigencia y estado">
            <div className="space-y-3">
              <div>
                <label className={fieldLabel} htmlFor="p-start">Desde</label>
                <input id="p-start" type="datetime-local" className={field} value={form.start} onChange={(e) => set("start", e.target.value)} />
              </div>
              <div>
                <label className={fieldLabel} htmlFor="p-end">Hasta</label>
                <input id="p-end" type="datetime-local" className={field} value={form.end} onChange={(e) => set("end", e.target.value)} />
              </div>
              <Check label="Activa" checked={form.is_active} onChange={(v) => set("is_active", v)} />
            </div>
          </Panel>

          <Panel title="Aplicación y límites">
            <div className="space-y-4">
              <Check label="Requiere cupón" hint="Si no, se aplica sola a quien cumpla las condiciones." checked={form.requires_coupon} onChange={(v) => set("requires_coupon", v)} />
              <Check label="Combinable con otras promociones" hint="Si no, se usa solo cuando da el mejor descuento." checked={form.stackable} onChange={(v) => set("stackable", v)} />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={fieldLabel} htmlFor="p-ul">Usos totales</label>
                  <input id="p-ul" type="number" min={0} className={field} value={form.usage_limit} onChange={(e) => set("usage_limit", e.target.value)} />
                </div>
                <div>
                  <label className={fieldLabel} htmlFor="p-pul">Por cliente</label>
                  <input id="p-pul" type="number" min={0} className={field} value={form.per_user_limit} onChange={(e) => set("per_user_limit", e.target.value)} />
                </div>
              </div>
              <p className="text-xs text-gray-400">0 = sin límite.</p>
              <div>
                <label className={fieldLabel} htmlFor="p-prio">Prioridad (0-100)</label>
                <input id="p-prio" type="number" min={0} max={100} className={field} value={form.priority} onChange={(e) => set("priority", e.target.value)} />
              </div>
            </div>
          </Panel>

          {!isNew && (
            <Panel title="Eliminar">
              <p className="mb-3 text-sm text-gray-400">Solo si nunca se usó en un pedido. Si no, desactivala.</p>
              <Button type="button" variant="danger" onClick={() => setConfirmDelete(true)} disabled={(promo?.stats.redemptions ?? 0) > 0}>
                <Trash2 className="mr-1 h-4 w-4" aria-hidden="true" /> Eliminar promoción
              </Button>
            </Panel>
          )}
        </div>
      </div>

      {/* Sticky reminder while there are unsaved edits */}
      {!isNew && dirty && (
        <div className="sticky bottom-4 z-20 mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 shadow-lg dark:border-amber-500/40 dark:bg-amber-500/10" role="status">
          <p className="text-sm font-medium text-amber-900 dark:text-amber-200">Tenés cambios sin guardar.</p>
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="ghost" onClick={() => saved && setForm(saved)} disabled={save.isPending}>Descartar</Button>
            <Button type="button" size="sm" onClick={() => save.mutate()} isLoading={save.isPending} disabled={!form.name.trim()}>Guardar cambios</Button>
          </div>
        </div>
      )}

      {confirmDelete && (
        <ConfirmDialog title="Eliminar promoción" confirmLabel="Eliminar" danger isLoading={remove.isPending}
          onClose={() => setConfirmDelete(false)} onConfirm={() => remove.mutate()}>
          Se borran la promoción y sus cupones. No se puede deshacer.
        </ConfirmDialog>
      )}
    </div>
  );
}
