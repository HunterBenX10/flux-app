"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import type { MonthSummary } from "@/lib/queries";

const SpendingScene = dynamic(() => import("../three/SpendingScene"), { ssr: false });

/** The dashboard's 3D year, downloaded only when the visitor scrolls near it. */
export default function YearScene({ summary }: { summary: MonthSummary[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [month, setMonth] = useState(summary[summary.length - 1]?.month ?? "");

  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "300px" });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className="scene h-[320px] overflow-hidden rounded-xl bg-panel sm:h-[420px]">
      {near && (
        <SpendingScene
          mode="months"
          summary={summary}
          breakdown={[]}
          selectedMonth={month}
          onSelectMonth={setMonth}
          selectedCategory={null}
          onSelectCategory={() => {}}
        />
      )}
    </div>
  );
}
