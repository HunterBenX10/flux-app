"use client";

import { useQuery } from "@apollo/client/react";
import { MONTH_DETAIL } from "@/lib/queries";
import { fmtShort, monthLabel, todayISO } from "@/lib/format";
import BudgetList, { byUsage } from "./BudgetList";
import { useDashboard } from "./DashboardProvider";

export default function BudgetsView() {
  const { month } = useDashboard();
  const { data, previousData } = useQuery(MONTH_DETAIL, { variables: { month, today: todayISO() } });
  const budgets = (data ?? previousData)?.budgets ?? [];
  const limit = budgets.reduce((s, b) => s + b.limit, 0);
  const spent = budgets.reduce((s, b) => s + b.spent, 0);
  const over = budgets.filter((b) => b.spent > b.limit).length;

  return (
    <section className="rounded-xl bg-panel p-4 sm:p-6">
      <h2 className="mb-3 flex min-h-10 items-center text-xl">Monthly budgets</h2>
      <p className="mb-6 max-w-prose text-soft">
        <strong className="font-semibold text-ink">
          {fmtShort(spent)} of {fmtShort(limit)}
        </strong>{" "}
        spent in {monthLabel(month)}. {over ? `${over} ${over === 1 ? "category is" : "categories are"} over budget.` : "Every category is within budget."}{" "}
        Limits apply to every month.
      </p>
      <BudgetList budgets={[...budgets].sort(byUsage)} editable />
    </section>
  );
}
