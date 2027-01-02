"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import { Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { MONTH_DETAIL, SET_BUDGET } from "@/lib/queries";
import { fmtShort, monthLabel, todayISO } from "@/lib/format";
import BudgetList, { byUsage } from "./BudgetList";
import { useDashboard } from "./DashboardProvider";
import Dialog from "./Dialog";

export default function BudgetsView() {
  const { month, categories } = useDashboard();
  const [adding, setAdding] = useState(false);
  const { data, previousData } = useQuery(MONTH_DETAIL, { variables: { month, today: todayISO() } });
  const budgets = (data ?? previousData)?.budgets ?? [];
  const limit = budgets.reduce((s, b) => s + b.limit, 0);
  const spent = budgets.reduce((s, b) => s + b.spent, 0);
  const unused = categories.filter((c) => !budgets.some((b) => b.category === c));
  const over = budgets.filter((b) => b.spent > b.limit).length;

  return (
    <section className="rounded-xl bg-panel p-4 sm:p-6">
      <div className="mb-3 flex min-h-10 items-center justify-between gap-4">
        <h2 className="text-xl">Monthly budgets</h2>
        {data && unused.length > 0 && (
          <button className="btn btn-quiet" onClick={() => setAdding(true)}>
            <Plus size={16} aria-hidden="true" />
            Add budget
          </button>
        )}
      </div>
      {adding && <AddBudget categories={unused} onClose={() => setAdding(false)} />}
      {data && !budgets.length && <p className="py-4 text-soft">Set a monthly limit for a category, and see how close you are to it.</p>}
      {budgets.length > 0 && <p className="mb-6 max-w-prose text-soft">
        <strong className="font-semibold text-ink">
          {fmtShort(spent)} of {fmtShort(limit)}
        </strong>{" "}
        spent in {monthLabel(month)}. {over ? `${over} ${over === 1 ? "category is" : "categories are"} over budget.` : "Every category is within budget."}{" "}
        Limits apply to every month. Set one to 0 to remove it.
      </p>}
      <BudgetList budgets={[...budgets].sort(byUsage)} editable />
    </section>
  );
}

function AddBudget({ categories, onClose }: { categories: string[]; onClose: () => void }) {
  const { notify } = useDashboard();
  const [setBudget, { loading, error }] = useMutation(SET_BUDGET, { refetchQueries: "active" });

  const submit = async (e: FormEvent<HTMLFormElement>, close: () => void) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const category = String(form.get("category"));
    const limit = Number(form.get("limit"));
    try {
      await setBudget({ variables: { category, limit } });
      notify({ text: `${category} budget set to ${fmtShort(limit)}` });
      close();
    } catch {
      // shown in the dialog
    }
  };

  return (
    <Dialog title="Add budget" onClose={onClose}>
      {(close) => (
        <form onSubmit={(e) => submit(e, close)} className="space-y-4">
          <label className="block text-sm text-soft">
            Category
            <select name="category" className="field mt-1">
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="block text-sm text-soft">
            Monthly limit
            <input name="limit" type="number" inputMode="decimal" min="0.01" max="1000000" step="0.01" required className="field mt-1" />
          </label>
          {error && (
            <p role="alert" className="text-sm text-over">
              {error.message}
            </p>
          )}
          <button className="btn btn-primary w-full" disabled={loading}>
            {loading ? "Saving…" : "Add budget"}
          </button>
        </form>
      )}
    </Dialog>
  );
}
