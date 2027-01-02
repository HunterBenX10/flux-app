import type { Metadata } from "next";
import BudgetsView from "@/components/dashboard/BudgetsView";

export const metadata: Metadata = { title: "Budgets | Flux" };

export default function Page() {
  return <BudgetsView />;
}
