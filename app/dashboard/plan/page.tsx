import type { Metadata } from "next";
import BudgetsView from "@/components/dashboard/BudgetsView";
import Goals from "@/components/dashboard/Goals";

export const metadata: Metadata = { title: "Plan | Flux" };

export default function Page() {
  return (
    <div className="grid items-start gap-5 xl:grid-cols-2">
      <Goals />
      <BudgetsView />
    </div>
  );
}
