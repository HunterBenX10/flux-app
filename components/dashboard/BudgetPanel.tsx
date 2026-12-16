"use client";

import { useMutation } from "@apollo/client/react";
import { useState } from "react";
import { SET_BUDGET, type BudgetRow } from "@/lib/queries";
import { colorFor, fmt, fmtShort } from "@/lib/format";

export default function BudgetPanel({
  budgets,
  month,
  selectedCategory,
  onSelectCategory,
}: {
  budgets: BudgetRow[];
  month: string;
  selectedCategory: string | null;
  onSelectCategory: (c: string | null) => void;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [setBudget] = useMutation(SET_BUDGET, { refetchQueries: ["MonthDetail"] });

  const sorted = [...budgets].sort((a, b) => b.spent / b.limit - a.spent / a.limit);

  const save = async (category: string) => {
    const limit = Number(draft);
    setEditing(null);
    if (!Number.isFinite(limit) || limit < 0) return;
    await setBudget({ variables: { category, limit } });
  };

  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="!mb-0 text-lg font-bold">Budgets</h2>
        <span className="text-xs text-slate-400">{month ? "click a limit to edit" : ""}</span>
      </div>
      <ul className="space-y-3">
        {sorted.map((b) => {
          const pct = b.limit ? (b.spent / b.limit) * 100 : 0;
          const over = b.spent > b.limit;
          const warn = !over && pct >= 85;
          const active = selectedCategory === b.category;
          return (
            <li key={b.category}>
              <div className="flex items-center justify-between gap-2 text-sm">
                <button
                  onClick={() => onSelectCategory(active ? null : b.category)}
                  className={`flex items-center gap-2 text-left ${active ? "text-white" : "text-slate-200 hover:text-white"}`}
                >
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: colorFor(b.category) }} />
                  <span className={active ? "font-semibold underline underline-offset-4" : ""}>{b.category}</span>
                </button>
                <span className="flex items-center gap-1 tabular-nums text-slate-300">
                  {fmt(b.spent)} /
                  {editing === b.category ? (
                    <input
                      autoFocus
                      type="number"
                      min={0}
                      step={10}
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onBlur={() => save(b.category)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") save(b.category);
                        if (e.key === "Escape") setEditing(null);
                      }}
                      className="w-20 rounded border border-blue-500 bg-black px-1 text-right text-white outline-none"
                    />
                  ) : (
                    <button
                      onClick={() => {
                        setEditing(b.category);
                        setDraft(String(b.limit));
                      }}
                      className="rounded px-1 hover:bg-white/10"
                      title="Edit limit"
                    >
                      {fmtShort(b.limit)}
                    </button>
                  )}
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${over ? "bg-red-500" : warn ? "bg-amber-400" : ""}`}
                  style={{
                    width: `${Math.min(pct, 100)}%`,
                    background: over || warn ? undefined : colorFor(b.category),
                  }}
                />
              </div>
              {over && <p className="mt-1 text-xs text-red-400">{fmt(b.spent - b.limit)} over budget</p>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
