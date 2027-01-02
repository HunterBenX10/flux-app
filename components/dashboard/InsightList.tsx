"use client";

import { CircleAlert, CircleCheck, Info } from "lucide-react";
import { useRouter } from "next/navigation";
import type { Insight } from "@/lib/queries";
import { useDashboard } from "./DashboardProvider";

const ICONS = { WARNING: CircleAlert, GOOD: CircleCheck, INFO: Info };
const COLORS = { WARNING: "text-over", GOOD: "text-in", INFO: "text-soft" };

export default function InsightList({ insights, columns = false }: { insights: Insight[]; columns?: boolean }) {
  const router = useRouter();
  const { setCategory } = useDashboard();
  return (
    <ul className={columns ? "grid gap-x-8 gap-y-5 lg:grid-cols-3" : "space-y-6"}>
      {insights.map((i) => {
        const Icon = ICONS[i.tone];
        return (
          <li key={i.id} className="flex gap-3">
            <Icon size={20} className={`mt-0.5 shrink-0 ${COLORS[i.tone]}`} aria-hidden="true" />
            <div>
              <p className="font-semibold">{i.title}</p>
              <p className="mt-0.5 text-sm text-soft">{i.detail}</p>
              {i.category && (
                <button
                  className="py-1.5 text-sm font-semibold text-foam underline-offset-4 hover:underline"
                  onClick={() => {
                    setCategory(i.category);
                    router.push("/dashboard/transactions");
                  }}
                >
                  See {i.category.toLowerCase()} transactions
                </button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
