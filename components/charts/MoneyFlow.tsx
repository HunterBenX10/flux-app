"use client";

import { useMemo, useState } from "react";
import type { CategoryTotal } from "@/lib/queries";
import { fmt, fmtShort } from "@/lib/format";
import { useWidth } from "./useWidth";

const GAP = 6;
const MIN_ROW = 26;
const BAR = 12;

interface Row {
  name: string;
  value: number;
  kind: "spent" | "kept";
}

/** Income on the left, streaming into each category and whatever is left over. */
export default function MoneyFlow({
  income,
  breakdown,
  height = 420,
  selected = null,
  onSelect,
}: {
  income: number;
  breakdown: CategoryTotal[];
  height?: number;
  selected?: string | null;
  onSelect?: (category: string) => void;
}) {
  const [ref, width] = useWidth<HTMLDivElement>(960);
  const [hover, setHover] = useState<string | null>(null);

  const layout = useMemo(() => {
    const spent = breakdown.reduce((s, c) => s + c.total, 0);
    const kept = Math.max(0, income - spent);
    const shortfall = Math.max(0, spent - income);
    const rows: Row[] = [
      ...(kept > 0 ? [{ name: "Left over", value: kept, kind: "kept" as const }] : []),
      ...breakdown.map((c) => ({ name: c.category, value: c.total, kind: "spent" as const })),
    ];
    const total = Math.max(income, spent);
    if (!total || !rows.length) return null;

    // Largest scale at which every row still has room for its label.
    const top = 4;
    const room = height - top * 2 - GAP * (rows.length - 1);
    let lo = 0;
    let hi = room / total;
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2;
      if (rows.reduce((s, r) => s + Math.max(r.value * mid, MIN_ROW), 0) <= room) lo = mid;
      else hi = mid;
    }
    const scale = lo;
    const barHeight = total * scale;
    const barTop = (height - barHeight) / 2;

    let y = top;
    let sourceY = barTop;
    const ribbons = rows.map((r) => {
      const thick = Math.max(r.value * scale, 1.5);
      const slot = Math.max(r.value * scale, MIN_ROW);
      const from = sourceY + (r.value * scale) / 2;
      const to = y + slot / 2;
      sourceY += r.value * scale;
      y += slot + GAP;
      return { ...r, thick, from, to, share: r.value / total };
    });
    return { ribbons, barTop, barHeight, total, shortfall, incomeHeight: income * scale };
  }, [income, breakdown, height]);

  if (!layout) {
    return (
      <div ref={ref} className="flex items-center justify-center text-soft" style={{ height }}>
        No money has moved this month yet.
      </div>
    );
  }

  const narrow = width < 560;
  const left = narrow ? 0 : 100;
  const right = width - (narrow ? 164 : 210);
  const x0 = left + BAR;
  const x1 = Math.max(right, x0 + 40);
  const mid = (x0 + x1) / 2;
  const active = hover ?? selected;

  return (
    <div ref={ref}>
      {narrow && (
        <p className="mb-2 text-sm text-soft">
          Money in <strong className="text-base text-ink">{fmt(income)}</strong>
        </p>
      )}
      <svg width="100%" height={height} role="group" aria-label={`Where ${fmt(income)} of income went`} className="block">
        {!narrow && (
          <text x={left - 14} y={height / 2} textAnchor="end" className="fill-soft text-sm">
            Money in
            <tspan x={left - 14} dy="1.4em" className="fill-ink text-lg font-semibold">
              {fmtShort(income)}
            </tspan>
          </text>
        )}
        <rect x={left} y={layout.barTop} width={BAR} height={Math.max(layout.incomeHeight, 1)} rx={3} fill="var(--color-in)" />
        {layout.shortfall > 0 && (
          <rect
            x={left}
            y={layout.barTop + layout.incomeHeight + 2}
            width={BAR}
            height={Math.max(layout.barHeight - layout.incomeHeight - 2, 1)}
            rx={3}
            fill="var(--color-over)"
          />
        )}
        {layout.ribbons.map((r) => {
          const color = r.kind === "kept" ? "var(--color-in)" : "var(--color-out)";
          const dim = active !== null && active !== r.name;
          const clickable = r.kind === "spent" && !!onSelect;
          const d = `M${x0} ${r.from}C${mid} ${r.from} ${mid} ${r.to} ${x1} ${r.to}`;
          const label = `${r.name}: ${fmt(r.value)}, ${(r.share * 100).toFixed(1)}%`;
          const select = () => clickable && onSelect?.(r.name);
          return (
            <g
              key={r.name}
              role={clickable ? "button" : "img"}
              tabIndex={clickable ? 0 : undefined}
              aria-label={clickable ? `${label}. Show transactions` : label}
              onClick={select}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  select();
                }
              }}
              onPointerEnter={() => setHover(r.name)}
              onPointerLeave={() => setHover(null)}
              onFocus={() => setHover(r.name)}
              onBlur={() => setHover(null)}
              style={{ opacity: dim ? 0.3 : 1, transition: "opacity 200ms" }}
            >
              <path d={d} fill="none" stroke={color} strokeWidth={Math.max(r.thick - 1.5, 1)} strokeOpacity={active === r.name ? 0.75 : 0.45} />
              <path
                d={d}
                fill="none"
                stroke={color}
                strokeWidth={Math.min(Math.max(r.thick * 0.12, 1), 5)}
                strokeLinecap="round"
                strokeDasharray="28 68"
                className="stream"
              />
              <rect x={x1} y={r.to - r.thick / 2} width={4} height={r.thick} rx={2} fill={color} />
              <rect x={x1 - 24} y={r.to - Math.max(r.thick, MIN_ROW) / 2} width={width - x1 + 24} height={Math.max(r.thick, MIN_ROW)} fill="transparent" />
              <text x={x1 + 14} y={r.to} dominantBaseline="central" className="fill-ink text-sm">
                {r.name}
              </text>
              <text x={width} y={r.to} dominantBaseline="central" textAnchor="end" className="fill-ink text-sm font-semibold tabular-nums">
                {active === r.name && !narrow ? `${(r.share * 100).toFixed(1)}%` : fmtShort(r.value)}
              </text>
            </g>
          );
        })}
      </svg>
      {layout.shortfall > 0 && (
        <p className="mt-2 text-sm text-over">Spending was {fmt(layout.shortfall)} more than income, shown in red on the left.</p>
      )}
    </div>
  );
}
