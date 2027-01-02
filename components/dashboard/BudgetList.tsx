"use client";

import { useMutation } from "@apollo/client/react";
import { CircleAlert, Pencil } from "lucide-react";
import { useRef, useState } from "react";
import { SET_BUDGET, type BudgetRow } from "@/lib/queries";
import { fmt, fmtShort } from "@/lib/format";
import CategoryIcon from "../CategoryIcon";
import { useDashboard } from "./DashboardProvider";

const used = (b: BudgetRow) => (b.limit ? (b.spent / b.limit) * 100 : b.spent ? 999 : 0);

export const byUsage = (a: BudgetRow, b: BudgetRow) => used(b) - used(a);

export default function BudgetList({ budgets, editable = false }: { budgets: BudgetRow[]; editable?: boolean }) {
  return (
    <ul className={editable ? "divide-y divide-line" : "space-y-5"}>
      {budgets.map((b) => (
        <Budget key={b.category} budget={b} editable={editable} />
      ))}
    </ul>
  );
}

function Budget({ budget: b, editable }: { budget: BudgetRow; editable: boolean }) {
  const { notify } = useDashboard();
  const [editing, setEditing] = useState(false);
  const finished = useRef(false);
  const [setBudget] = useMutation(SET_BUDGET, { refetchQueries: "active" });
  const pct = used(b);
  const over = b.spent > b.limit;

  const finish = async (value: string | null) => {
    if (finished.current) return; // Enter and Escape also trigger blur
    finished.current = true;
    setEditing(false);
    const limit = Number(value);
    if (!value || !Number.isFinite(limit) || limit < 0 || limit === b.limit) return;
    try {
      await setBudget({ variables: { category: b.category, limit } });
      notify({ text: limit ? `${b.category} budget set to ${fmtShort(limit)}` : `${b.category} budget removed` });
    } catch {
      notify({ tone: "error", text: `Couldn't change the ${b.category} budget. Try again.` });
    }
  };

  return (
    <li className={editable ? "py-5 first:pt-0 last:pb-0" : ""}>
      <div className="flex min-h-9 items-center gap-3">
        <CategoryIcon category={b.category} />
        <span className="min-w-0 flex-1 truncate font-medium">{b.category}</span>
        <span className="flex items-center gap-1.5 text-sm tabular-nums text-soft">
          <strong className="text-base font-semibold text-ink">{fmtShort(b.spent)}</strong>
          <span>of</span>
          {editing ? (
            <input
              autoFocus
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              defaultValue={b.limit}
              aria-label={`${b.category} budget`}
              onFocus={(e) => e.target.select()}
              onBlur={(e) => finish(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") finish(e.currentTarget.value);
                if (e.key === "Escape") finish(null);
              }}
              className="field !w-24"
            />
          ) : editable ? (
            <button
              onClick={() => {
                finished.current = false;
                setEditing(true);
              }}
              aria-label={`Edit ${b.category} budget, now ${fmtShort(b.limit)}`}
              className="inline-flex min-h-9 items-center gap-2 rounded-md px-2 font-semibold text-ink hover:bg-raised"
            >
              {fmtShort(b.limit)}
              <Pencil size={14} className="text-soft" aria-hidden="true" />
            </button>
          ) : (
            fmtShort(b.limit)
          )}
        </span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-raised">
        <div
          className={`h-full origin-left rounded-full transition-transform duration-500 ${over ? "bg-over" : "bg-out"}`}
          style={{ transform: `scaleX(${Math.min(pct, 100) / 100})` }}
        />
      </div>
      {over ? (
        <p className="mt-1.5 flex items-center gap-1.5 text-sm text-over">
          <CircleAlert size={14} aria-hidden="true" />
          {fmt(b.spent - b.limit)} over budget
        </p>
      ) : (
        editable && <p className="mt-1.5 text-sm text-soft">{fmt(b.limit - b.spent)} left</p>
      )}
    </li>
  );
}
