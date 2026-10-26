/**
 * Small inline-SVG charts for the admin. Follows the dataviz skill specs:
 * single series (no legend, the title names it), 2px line + 10% area wash,
 * hairline recessive grid, selective direct label (last value), crosshair
 * tooltip on hover AND keyboard, table view for screen readers.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { cn } from "@/utils/cn";
import { compact } from "@/utils/orders";

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.getBoundingClientRect().width); // first paint, before any resize event
    const ro = new ResizeObserver(([entry]) => setWidth(entry!.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Round the axis maximum up to a clean value (1, 2, 2.5, 5 × 10^n). */
function niceMax(value: number): number {
  if (value <= 0) return 1;
  const exp = 10 ** Math.floor(Math.log10(value));
  const f = value / exp;
  const step = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return step * exp;
}


export interface TrendPoint {
  label: string; // x label (e.g. "14 oct")
  value: number;
  /** Extra rows shown in the tooltip, e.g. [["Pedidos", "3"]] */
  extra?: [string, string][];
}

export function TrendChart({
  data,
  format,
  ariaLabel,
  height = 220,
}: {
  data: TrendPoint[];
  format: (n: number) => string;
  ariaLabel: string;
  height?: number;
}) {
  const [wrapRef, width] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);

  const pad = { top: 16, right: 56, bottom: 28, left: 44 };
  const innerW = Math.max(0, width - pad.left - pad.right);
  const innerH = height - pad.top - pad.bottom;
  const max = niceMax(Math.max(...data.map((d) => d.value), 0));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  const x = (i: number) => pad.left + (data.length > 1 ? (i / (data.length - 1)) * innerW : innerW / 2);
  const y = (v: number) => pad.top + innerH - (v / max) * innerH;

  const line = data.map((d, i) => `${i ? "L" : "M"}${x(i)},${y(d.value)}`).join(" ");
  const area = data.length ? `${line} L${x(data.length - 1)},${y(0)} L${x(0)},${y(0)} Z` : "";
  const last = data.length - 1;
  const labelEvery = Math.ceil(data.length / Math.max(1, Math.floor(innerW / 70)));

  const onPointer = (clientX: number) => {
    const rect = wrapRef.current!.getBoundingClientRect();
    const rel = clientX - rect.left - pad.left;
    const i = Math.round((rel / innerW) * (data.length - 1));
    setActive(Math.min(last, Math.max(0, i)));
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const delta = e.key === "ArrowRight" ? 1 : -1;
      setActive((a) => Math.min(last, Math.max(0, (a ?? last) + delta)));
    } else if (e.key === "Escape") setActive(null);
  };

  const point = active != null ? data[active] : null;

  return (
    <div>
      <div
        ref={wrapRef}
        className="relative outline-none focus-visible:ring-2 focus-visible:ring-primary-500 rounded-lg"
        tabIndex={0}
        role="img"
        aria-label={`${ariaLabel}. Usá las flechas para recorrer los valores.`}
        onPointerMove={(e) => onPointer(e.clientX)}
        onPointerLeave={() => setActive(null)}
        onFocus={() => setActive(last)}
        onBlur={() => setActive(null)}
        onKeyDown={onKey}
        style={{ height }}
      >
        {width > 0 && (
          <svg width={width} height={height} className="block overflow-visible">
            {/* Recessive hairline grid + compact y ticks */}
            {ticks.map((t) => (
              <g key={t}>
                <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} className="stroke-surface-600" strokeWidth={1} />
                <text x={pad.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-gray-400 text-[11px] tabular-nums">
                  {compact(t)}
                </text>
              </g>
            ))}
            {data.map((d, i) =>
              i % labelEvery === 0 || i === last ? (
                <text key={d.label} x={x(i)} y={height - 8} textAnchor="middle" className="fill-gray-400 text-[11px]">
                  {d.label}
                </text>
              ) : null
            )}

            <path d={area} className="fill-chart-1" fillOpacity={0.1} />
            <path d={line} fill="none" className="stroke-chart-1" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />

            {/* Direct label on the last value only */}
            {data.length > 0 && active == null && (
              <>
                <circle cx={x(last)} cy={y(data[last]!.value)} r={4} className="fill-chart-1 stroke-surface-800" strokeWidth={2} />
                <text x={x(last) + 8} y={y(data[last]!.value)} dy="0.32em" className="fill-white text-xs font-semibold">
                  {compact(data[last]!.value)}
                </text>
              </>
            )}

            {/* Crosshair */}
            {point && active != null && (
              <>
                <line x1={x(active)} x2={x(active)} y1={pad.top} y2={pad.top + innerH} className="stroke-gray-400" strokeWidth={1} />
                <circle cx={x(active)} cy={y(point.value)} r={5} className="fill-chart-1 stroke-surface-800" strokeWidth={2} />
              </>
            )}
          </svg>
        )}

        {point && active != null && (
          <div
            className="pointer-events-none absolute top-2 z-10 min-w-36 rounded-xl border border-surface-600 bg-surface-800 px-3 py-2 text-sm shadow-lg"
            style={{
              left: Math.min(Math.max(x(active) - 72, 0), Math.max(0, width - 160)),
            }}
            aria-live="polite"
          >
            <p className="font-semibold tabular-nums text-white">{format(point.value)}</p>
            <p className="text-xs text-gray-400">{point.label}</p>
            {point.extra?.map(([k, v]) => (
              <p key={k} className="mt-1 flex justify-between gap-4 text-xs text-gray-300">
                <span>{k}</span>
                <span className="tabular-nums font-semibold text-white">{v}</span>
              </p>
            ))}
          </div>
        )}
      </div>

      {/* Table view: the same numbers without hovering */}
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-xs font-semibold text-gray-400 hover:text-primary-600">Ver datos en tabla</summary>
        <div className="mt-2 max-h-56 overflow-auto rounded-lg border border-surface-600">
          <table className="w-full text-xs">
            <thead className="bg-surface-900 text-gray-400">
              <tr>
                <th className="px-3 py-2 text-left font-semibold">Día</th>
                <th className="px-3 py-2 text-right font-semibold">Valor</th>
                {data[0]?.extra?.map(([k]) => (
                  <th key={k} className="px-3 py-2 text-right font-semibold">{k}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-600 text-gray-300">
              {data.map((d) => (
                <tr key={d.label}>
                  <td className="px-3 py-1.5">{d.label}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{format(d.value)}</td>
                  {d.extra?.map(([k, v]) => (
                    <td key={k} className="px-3 py-1.5 text-right tabular-nums">{v}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

/** Horizontal bars, one hue (magnitude). Label left, value at the tip. */
export function BarList({ items, total }: { items: { label: ReactNode; value: number; key: string }[]; total?: number }) {
  const max = Math.max(...items.map((i) => i.value), 1);
  const sum = total ?? items.reduce((s, i) => s + i.value, 0);
  return (
    <ul className="space-y-3">
      {items.map((item) => {
        const pct = (item.value / max) * 100;
        return (
          <li key={item.key} className="group">
            <div className="mb-1 flex items-center justify-between gap-3 text-sm">
              <span className="text-gray-300">{item.label}</span>
              <span className="tabular-nums text-gray-400">
                <strong className="font-semibold text-white">{item.value}</strong>
                {sum > 0 && <span className="ml-1.5 text-xs">({Math.round((item.value / sum) * 100)}%)</span>}
              </span>
            </div>
            <div className="h-2.5 w-full rounded-r-[4px] bg-surface-700" aria-hidden="true">
              <div
                className="h-full rounded-r-[4px] bg-chart-1 transition-[filter] group-hover:brightness-110"
                style={{ width: `${Math.max(pct, item.value > 0 ? 2 : 0)}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Tiny trend in the de-emphasis gray with the current period in the accent. */
export function Sparkline({ values, className }: { values: number[]; className?: string }) {
  const w = 96;
  const h = 32;
  const max = Math.max(...values, 1);
  const pts = values.map((v, i) => [(i / Math.max(1, values.length - 1)) * (w - 4) + 2, h - 3 - (v / max) * (h - 6)] as const);
  const d = pts.map(([px, py], i) => `${i ? "L" : "M"}${px},${py}`).join(" ");
  const lastPt = pts[pts.length - 1];
  return (
    <svg width={w} height={h} className={cn("overflow-visible", className)} aria-hidden="true">
      <path d={d} fill="none" className="stroke-gray-400" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
      {lastPt && <circle cx={lastPt[0]} cy={lastPt[1]} r={3} className="fill-chart-1 stroke-surface-800" strokeWidth={1.5} />}
    </svg>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  trend,
  to,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon: React.ElementType;
  trend?: number[];
  to?: string;
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-gray-400">{label}</p>
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-tint-mint text-primary-600">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
      </div>
      <div className="mt-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          {/* Proportional figures for a standalone value */}
          <p className="truncate font-display text-2xl font-semibold text-white">{value}</p>
          {hint && <p className="mt-1 text-xs text-gray-400">{hint}</p>}
        </div>
        {trend && trend.length > 1 && <Sparkline values={trend} />}
      </div>
    </>
  );
  const cls = "block rounded-2xl border border-surface-600 bg-surface-800 p-5";
  return to ? (
    <Link to={to} className={cn(cls, "transition hover:border-primary-600/50")}>{body}</Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}
