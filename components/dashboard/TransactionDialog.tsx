"use client";

import { useMutation } from "@apollo/client/react";
import { X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ADD_TRANSACTION, UPDATE_TRANSACTION, type Tx } from "@/lib/queries";
import { INCOME_CATEGORIES, todayISO } from "@/lib/format";
import { useDashboard } from "./DashboardProvider";

export default function TransactionDialog({ tx, onClose }: { tx?: Tx; onClose: () => void }) {
  const { categories, notify } = useDashboard();
  const dialog = useRef<HTMLDialogElement>(null);
  const [type, setType] = useState<Tx["type"]>(tx?.type ?? "EXPENSE");
  const [category, setCategory] = useState(tx?.category ?? "Groceries");
  const [add, adding] = useMutation(ADD_TRANSACTION, { refetchQueries: "active" });
  const [update, updating] = useMutation(UPDATE_TRANSACTION, { refetchQueries: "active" });
  const saving = adding.loading || updating.loading;
  const error = adding.error ?? updating.error;

  useEffect(() => dialog.current?.showModal(), []);

  const options = type === "INCOME" ? INCOME_CATEGORIES : categories;

  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const input = {
      date: String(f.get("date")),
      description: String(f.get("description")).trim(),
      amount: Number(f.get("amount")),
      type,
      category,
    };
    try {
      if (tx) await update({ variables: { id: tx.id, input } });
      else await add({ variables: { input } });
    } catch {
      return; // shown in the form
    }
    notify({ text: tx ? "Changes saved" : `${input.description} added` });
    dialog.current?.close();
  };

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
      aria-labelledby="tx-title"
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-xl bg-panel p-0 text-ink"
    >
      <form onSubmit={save} className="space-y-4 p-5">
        <div className="flex items-center justify-between">
          <h2 id="tx-title" className="text-xl">
            {tx ? "Edit transaction" : "Add transaction"}
          </h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={() => dialog.current?.close()}>
            <X size={18} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-lg bg-deep p-1" role="group" aria-label="Type">
          {(["EXPENSE", "INCOME"] as const).map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={type === t}
              onClick={() => {
                if (t === type) return;
                setType(t);
                setCategory(t === "INCOME" ? INCOME_CATEGORIES[0] : "Groceries");
              }}
              className={`rounded-md py-2 text-sm font-semibold ${type === t ? "bg-raised text-ink" : "text-soft hover:text-ink"}`}
            >
              {t === "EXPENSE" ? "Money out" : "Money in"}
            </button>
          ))}
        </div>

        <label className="block text-sm text-soft">
          Description
          <input name="description" required maxLength={80} defaultValue={tx?.description} autoFocus className="field mt-1" />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm text-soft">
            Amount
            <input name="amount" type="number" inputMode="decimal" required min="0.01" max="1000000" step="0.01" defaultValue={tx?.amount} className="field mt-1" />
          </label>
          <label className="block text-sm text-soft">
            Date
            <input name="date" type="date" required defaultValue={tx?.date ?? todayISO()} className="field mt-1" />
          </label>
        </div>
        <label className="block text-sm text-soft">
          Category
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="field mt-1">
            {options.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>

        {error && (
          <p role="alert" className="text-sm text-over">
            That didn&apos;t save: {error.message}
          </p>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn btn-quiet" onClick={() => dialog.current?.close()}>
            Cancel
          </button>
          <button className="btn btn-primary" disabled={saving}>
            {saving ? "Saving…" : tx ? "Save changes" : "Add transaction"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
