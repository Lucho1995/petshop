import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { BadgePercent, Pencil, Plus, Power } from "lucide-react";
import { promotionsAdminApi } from "@/api/promotions";
import {
  Badge,
  EmptyState,
  PageHeader,
  Pagination,
  SearchInput,
  TableEmpty,
  TableSkeleton,
  Toolbar,
  type Tone,
} from "@/components/admin/ui";
import { field, iconButton, table } from "@/components/admin/styles";
import { KIND_LABELS, promoHeadline } from "@/utils/promotions";
import { formatMoney, formatOrderDate } from "@/utils/orders";
import { useDebounced } from "@/utils/useDebounced";
import { cn } from "@/utils/cn";
import type { AdminPromotion } from "@/types";

function lifecycle(p: AdminPromotion): { label: string; tone: Tone } {
  const now = Date.now();
  if (!p.is_active) return { label: "Inactiva", tone: "neutral" };
  if (new Date(p.end_date).getTime() < now) return { label: "Finalizada", tone: "neutral" };
  if (new Date(p.start_date).getTime() > now) return { label: "Programada", tone: "info" };
  return { label: "Vigente", tone: "success" };
}

const headline = (p: AdminPromotion) =>
  promoHeadline({
    kind: p.discount_type,
    discount_value: p.discount_value,
    buy_quantity: p.buy_quantity,
    pay_quantity: p.pay_quantity,
    tiers: p.tiers,
  });

export default function PromotionsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [kind, setKind] = useState("");
  const debounced = useDebounced(search);

  const params = { page, per_page: 20, search: debounced || undefined, status: status || undefined, kind: kind || undefined };
  const { data, isLoading, isFetching, isError } = useQuery({
    queryKey: ["admin", "promotions", params],
    queryFn: () => promotionsAdminApi.list(params).then((r) => r.data),
    placeholderData: (prev) => prev,
  });

  const toggle = useMutation({
    mutationFn: (p: AdminPromotion) => promotionsAdminApi.setActive(p.id, !p.is_active),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "promotions"] });
      toast.success(res.data.is_active ? "Promoción activada" : "Promoción desactivada");
    },
    onError: () => toast.error("No se pudo actualizar la promoción"),
  });

  const items = data?.items ?? [];
  const newButton = (
    <Link
      to="/admin/promotions/new"
      className="inline-flex items-center gap-1.5 rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-on-primary transition hover:bg-primary-700"
    >
      <Plus className="h-4 w-4" aria-hidden="true" /> Nueva promoción
    </Link>
  );

  return (
    <>
      <PageHeader
        title="Promociones y cupones"
        description="Descuentos automáticos y con código: porcentajes, montos, 3x2, segunda unidad, por cantidad y envío gratis."
        actions={newButton}
      />

      <Toolbar>
        <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Nombre de la promoción" label="Buscar promociones" />
        <div className="w-40">
          <label htmlFor="promo-status" className="sr-only">Estado</label>
          <select id="promo-status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className={field}>
            <option value="">Todos los estados</option>
            <option value="active">Vigentes</option>
            <option value="scheduled">Programadas</option>
            <option value="expired">Finalizadas</option>
            <option value="inactive">Inactivas</option>
          </select>
        </div>
        <div className="w-56">
          <label htmlFor="promo-kind" className="sr-only">Tipo</label>
          <select id="promo-kind" value={kind} onChange={(e) => { setKind(e.target.value); setPage(1); }} className={field}>
            <option value="">Todos los tipos</option>
            {Object.entries(KIND_LABELS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select>
        </div>
      </Toolbar>

      {data && data.pagination.total === 0 && !debounced && !status && !kind ? (
        <EmptyState
          icon={BadgePercent}
          title="Todavía no hay promociones"
          description="Creá un descuento automático (por ejemplo, 3x2 en juguetes) o un cupón para tus clientes."
          action={newButton}
        />
      ) : (
        <div className={table.wrapper}>
          <table className={table.table}>
            <thead className={table.thead}>
              <tr>
                <th scope="col" className={table.th}>Promoción</th>
                <th scope="col" className={table.th}>Activación</th>
                <th scope="col" className={table.th}>Vigencia</th>
                <th scope="col" className={table.th}>Estado</th>
                <th scope="col" className={table.thRight}>Usos</th>
                <th scope="col" className={table.thRight}>Descontado</th>
                <th scope="col" className={table.th}><span className="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody className={cn(table.tbody, isFetching && !isLoading && "opacity-60")}>
              {isLoading && <TableSkeleton cols={7} />}
              {isError && <TableEmpty cols={7}>No se pudieron cargar las promociones.</TableEmpty>}
              {data && items.length === 0 && <TableEmpty cols={7}>Ninguna promoción coincide con el filtro.</TableEmpty>}
              {items.map((p) => {
                const life = lifecycle(p);
                return (
                  <tr key={p.id} className={table.tr}>
                    <td className={table.td}>
                      <Link to={`/admin/promotions/${p.id}`} className="font-medium text-white hover:text-primary-600">{p.name}</Link>
                      <p className="text-xs text-gray-400">{headline(p)} · {KIND_LABELS[p.discount_type]}</p>
                    </td>
                    <td className={table.td}>
                      {p.requires_coupon ? (
                        <Badge tone="violet">Cupón · {p.stats.coupons}</Badge>
                      ) : (
                        <Badge tone="brand">Automática</Badge>
                      )}
                    </td>
                    <td className={cn(table.td, "whitespace-nowrap tabular-nums")}>
                      {formatOrderDate(p.start_date)} – {formatOrderDate(p.end_date)}
                    </td>
                    <td className={table.td}><Badge tone={life.tone}>{life.label}</Badge></td>
                    <td className={table.tdNum}>
                      {p.stats.redemptions}
                      {p.usage_limit > 0 && <span className="text-gray-400"> / {p.usage_limit}</span>}
                    </td>
                    <td className={table.tdNum}>{formatMoney(p.stats.total_discount)}</td>
                    <td className={table.td}>
                      <div className="flex justify-end gap-1">
                        <button
                          onClick={() => toggle.mutate(p)}
                          aria-label={p.is_active ? `Desactivar ${p.name}` : `Activar ${p.name}`}
                          title={p.is_active ? "Desactivar" : "Activar"}
                          className={cn(iconButton, p.is_active ? "hover:text-amber-500" : "hover:text-green-500")}
                        >
                          <Power className="h-4 w-4" />
                        </button>
                        <Link to={`/admin/promotions/${p.id}`} aria-label={`Editar ${p.name}`} title="Editar" className={cn(iconButton, "hover:text-primary-600")}>
                          <Pencil className="h-4 w-4" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Pagination pagination={data?.pagination} onPage={setPage} />
    </>
  );
}
