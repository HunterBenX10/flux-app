"use client";

import { useState } from "react";
import { fmtShort, monthLabel } from "@/lib/format";
import { useWidth } from "./useWidth";

const H = 44;

export default function Sparkline({
  points,
  selected,
  color,
  name,
}: {
  points: { month: string; value: number }[];
  selected: string;
  color: string;
  name: string;
}) {
  const [ref, width] = useWidth<HTMLDivElement>(200);
  const [hover, setHover] = useState<number | null>(null);
  if (points.length < 2) return null;

  const values = points.map((p) => p.value);
  const min = Math.min(0, ...values);
  const max = Math.max(1, ...values);
  const x = (i: number) => 6 + (i / (points.length - 1)) * (width - 12);
  const y = (v: number) => H - 6 - ((v - min) / (max - min)) * (H - 12);
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join("");
  const index = hover ?? points.findIndex((p) => p.month === selected);
  const point = points[index];

  return (
    <div
      ref={ref}
      className="relative mt-3"
      onPointerMove={(e) => {
        const box = e.currentTarget.getBoundingClientRect();
        const i = Math.round(((e.clientX - box.left - 6) / (width - 12)) * (points.length - 1));
        setHover(Math.min(points.length - 1, Math.max(0, i)));
      }}
      onPointerLeave={() => setHover(null)}
    >
      <svg width="100%" height={H} role="img" aria-label={`${name} over ${points.length} months, from ${fmtShort(values[0])} to ${fmtShort(values[values.length - 1])}`} className="block">
        <path d={`${line}L${x(points.length - 1)} ${y(min)}L${x(0)} ${y(min)}Z`} fill={color} opacity={0.1} />
        <path d={line} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {point && <circle cx={x(index)} cy={y(point.value)} r={5} fill={color} stroke="var(--color-panel)" strokeWidth={2} />}
      </svg>
      {hover !== null && point && (
        <span
          className="pointer-events-none absolute bottom-full z-10 whitespace-nowrap rounded-md bg-raised px-2 py-1 text-xs text-ink"
          style={index > points.length / 2 ? { right: width - x(index) } : { left: x(index) }}
        >
          {monthLabel(point.month, "short")} {fmtShort(point.value)}
        </span>
      )}
    </div>
  );
}
