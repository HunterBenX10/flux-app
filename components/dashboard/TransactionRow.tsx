"use client";

import { Pencil, Trash2 } from "lucide-react";
import type { Tx } from "@/lib/queries";
import { dayLabel, fmt } from "@/lib/format";
import CategoryIcon from "../CategoryIcon";
import { useDashboard } from "./DashboardProvider";

export default function TransactionRow({ tx, actions = false }: { tx: Tx; actions?: boolean }) {
  const { openForm, removeTx } = useDashboard();
  return (
    <li className="flex items-center gap-3 py-2.5">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-raised">
        <CategoryIcon category={tx.category} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{tx.description}</p>
        <p className="text-sm text-soft">
          {dayLabel(tx.date)}, {tx.category}
        </p>
      </div>
      <span className="whitespace-nowrap font-semibold tabular-nums">
        {tx.type === "INCOME" ? "+" : "−"}
        {fmt(tx.amount)}
      </span>
      {actions && (
        <span className="-mr-2 flex">
          <button className="icon-btn" aria-label={`Edit ${tx.description}`} title="Edit" onClick={() => openForm(tx)}>
            <Pencil size={16} />
          </button>
          <button className="icon-btn" aria-label={`Delete ${tx.description}`} title="Delete" onClick={() => removeTx(tx)}>
            <Trash2 size={16} />
          </button>
        </span>
      )}
    </li>
  );
}
